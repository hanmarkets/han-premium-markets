import { HAN, LOCK, WEEK, readLock } from './han-economy.mjs';

export function createLockClient({ rpc, account, token, associated }) {
  const { PublicKey, TransactionInstruction, Keypair, SystemProgram } = solanaWeb3;
  const mint = new PublicKey(HAN);
  const program = new PublicKey(LOCK);
  const encode = value => new TextEncoder().encode(value);
  const derive = (...seeds) => PublicKey.findProgramAddressSync(seeds, program)[0];
  const escrowFor = base => derive(encode('escrow'),base);
  const event = derive(encode('__event_authority'));
  const ata = owner => PublicKey.findProgramAddressSync([owner.toBytes(),token.toBytes(),mint.toBytes()],associated)[0];
  const bytes = info => Uint8Array.from(atob(info.data[0]), c => c.charCodeAt(0));
  const clock = 'SysvarC1ock11111111111111111111111111111111';
  async function read(owner, address) {
    const escrow = address ? new PublicKey(address) : null;
    const keys = [clock, ata(owner).toBase58()];
    if (escrow) keys.push(address, ata(escrow).toBase58());
    const {value:[time,balance,state,vault]} = await rpc('getMultipleAccounts',[keys,{encoding:'base64',commitment:'confirmed'}]);
    const now = Number(new DataView(bytes(time).buffer).getBigInt64(32,true));
    const available = balance ? new DataView(bytes(balance).buffer).getBigUint64(64,true) : 0n;
    if (!escrow) return {now,available};
    if (state?.owner !== LOCK || vault?.owner !== token.toBase58()) throw Error('Check the lock address and connected wallet.');
    const position = readLock(bytes(state),bytes(vault),owner.toBytes(),escrow.toBytes(),mint.toBytes(),base=>escrowFor(base).toBytes());
    return {...position,now,available,escrow};
  }
  function plan(owner, position, amount) {
    const signer = position.escrow ? undefined : Keypair.generate();
    const escrow = position.escrow ?? escrowFor(signer.publicKey.toBytes());
    const target = signer ? escrow : owner;
    const create = new TransactionInstruction({programId:associated, data:Uint8Array.of(1), keys:[
      account(owner,true,true),account(ata(target),true),account(target),account(mint),
      account(SystemProgram.programId),account(token)
    ]});
    const u64 = n => {
      const buffer = new Uint8Array(8);
      new DataView(buffer.buffer).setBigUint64(0,BigInt(n),true);
      return Array.from(buffer);
    };
    const common = [account(escrow,true),account(mint),account(ata(escrow),true),account(owner,true,true),account(ata(owner),true)];
    const keys = signer
      ? [account(signer.publicKey,true,true),...common,account(owner),account(token),account(SystemProgram.programId)]
      : [...common,account(new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')),account(token)];
    keys.push(account(event),account(program));
    const data = signer
      ? [181,155,104,183,182,128,35,47,...[position.now,position.now,WEEK,0,amount,1].flatMap(u64),0,0,0]
      : [229,87,46,162,21,157,231,114,...u64(position.remaining),0];
    return {escrow, signer, instructions:[create,new TransactionInstruction({programId:program,keys,data:Uint8Array.from(data)})]};
  }
  return {read,plan};
}
