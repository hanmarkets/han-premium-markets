export const HAN = 'ow9RCNLa1G1AHFkU17FTTRfizdzZUxBoULTVYKwyHan';
export const WEEK = 604800;
export const LOCK = 'LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn';

export function readLock(data, vault, owner, escrow, mint, derive) {
  const matches = (offset, bytes) => bytes.every((byte, i) => data[offset+i] === byte);
  const fields = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const amount = offset => fields.getBigUint64(offset, true);
  if (data.length < 208 || vault.length !== 165 ||
      !matches(0, [244,119,183,4,73,116,135,195]) ||
      !matches(8, owner) || !matches(40, mint) || !matches(72, owner) ||
      !derive(data.slice(104,136)).every((byte,i) => byte === escrow[i]) ||
      data.slice(137,140).some(Boolean) || amount(152) !== BigInt(WEEK) ||
      amount(160) || amount(176) !== 1n || amount(192) !== amount(144) || amount(200) ||
      !mint.every((byte,i) => byte === vault[i]) ||
      !escrow.every((byte,i) => byte === vault[32+i]) || vault[108] !== 1) {
    throw Error('This is not a valid seven-day HAN position for this wallet.');
  }
  const remaining = amount(168) - amount(184);
  const balance = new DataView(vault.buffer,vault.byteOffset,vault.byteLength).getBigUint64(64,true);
  if (remaining < 0n || remaining > balance) throw Error('Check escrow funding.');
  const start = Number(amount(144));
  return { start, unlock:start+WEEK, remaining };
}

export function quote(collateral, staked, matches, policy) {
  const bps = staked ? policy.discountedBps : policy.standardBps;
  if (typeof collateral !== 'bigint' || collateral < 0n ||
      !Number.isInteger(bps) || bps < 0 || bps > 10000 ||
      !Number.isInteger(policy.reserveBps) || policy.reserveBps < 0 || policy.reserveBps > 10000) {
    throw Error('Invalid collateral or fee configuration.');
  }
  const fee = matches ? collateral * BigInt(bps) / 10000n : 0n;
  const reserve = fee * BigInt(policy.reserveBps) / 10000n;
  return {fee,reserve,reward:fee-reserve,total:collateral+fee};
}
