import mongoose from 'mongoose';
import { Item, Claim } from './models.js';
import { HttpError } from './validation.js';
import { requireOwner } from './security.js';

// Every write involving claims touches the parent item inside the same transaction.
// Concurrent transactions then conflict and retry against the newly committed state.
export async function lockedItem(id, session) {
  const item = await Item.findOneAndUpdate({ _id: id }, { $inc: { revision: 1 } }, { new: true, session });
  if (!item) throw new HttpError(404, 'Item not found.');
  return item;
}
export async function submitClaim(itemId, user, evidence) {
  return mongoose.connection.transaction(async session => {
    const item = await lockedItem(itemId, session);
    if (String(item.creator) === String(user._id)) throw new HttpError(409, 'You cannot respond to your own listing.');
    if (item.status !== 'open') throw new HttpError(409, 'This item is not accepting new responses.');
    if (await Claim.exists({ item: itemId, claimant: user._id, active: true }).session(session)) throw new HttpError(409, 'You already have an active response for this item.');
    const [claim] = await Claim.create([{ item: itemId, claimant: user._id, evidence, responseType: item.type === 'found' ? 'ownership' : 'recovery' }], { session });
    return claim;
  });
}
export async function reviewClaim(claimId, user, input) {
  return mongoose.connection.transaction(async session => {
    const claim = await Claim.findById(claimId).session(session);
    if (!claim) throw new HttpError(404, 'Response not found.');
    const item = await lockedItem(claim.item, session);
    requireOwner(item, user);
    if (String(claim.claimant) === String(user._id)) throw new HttpError(403, 'A reviewer cannot decide their own response.');
    if (claim.status !== 'pending') throw new HttpError(409, 'Only pending responses can be reviewed.');
    if (!['open', 'reserved'].includes(item.status)) throw new HttpError(409, 'This listing is closed.');
    if (input.status === 'approved') {
      if (item.status !== 'open' || item.approvedClaim) throw new HttpError(409, 'Another response is already approved.');
      item.status = 'reserved'; item.approvedClaim = claim._id;
      await item.save({ session });
    }
    claim.status = input.status; claim.active = input.status === 'approved';
    claim.reviewer = user._id; claim.reviewNote = input.reviewNote; claim.reviewedAt = new Date();
    await claim.save({ session });
    return claim;
  });
}
export async function confirmRecovery(itemId, user) {
  return mongoose.connection.transaction(async session => {
    const item = await lockedItem(itemId, session);
    requireOwner(item, user);
    if (item.status !== 'reserved' || !item.approvedClaim) throw new HttpError(409, 'Approve a response before confirming physical recovery.');
    item.status = 'recovered';
    await item.save({ session });
    await Claim.updateMany({ item: item._id, status: 'pending' }, { $set: { status: 'rejected', active: false, reviewer: user._id, reviewedAt: new Date(), reviewNote: 'Closed automatically: the item has been physically recovered.' } }, { session });
    return item;
  });
}
export async function setItemStatus(itemId, user, status) {
  return mongoose.connection.transaction(async session => {
    const item = await lockedItem(itemId, session);
    requireOwner(item, user);
    if (!((item.status === 'open' && status === 'closed') || (item.status === 'closed' && status === 'open'))) throw new HttpError(409, 'Only open ↔ closed transitions are allowed here. Use the recovery workflow for reserved items.');
    item.status = status; await item.save({ session });
    if (status === 'closed') await Claim.updateMany({ item: item._id, status: 'pending' }, { $set: { status: 'rejected', active: false, reviewer: user._id, reviewedAt: new Date(), reviewNote: 'Closed automatically: the listing was closed by its reporter or an administrator.' } }, { session });
    return item;
  });
}
