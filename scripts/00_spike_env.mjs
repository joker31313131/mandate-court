// Spike: cetak environment ERC-7710 (MetaMask Smart Accounts Kit) + saldo wallet.
// Tanpa private key. Jalankan: node scripts/00_spike_env.mjs
import { getSmartAccountsEnvironment } from '@metamask/smart-accounts-kit';
import { createPublicClient, http, formatEther } from 'viem';
import { baseSepolia } from 'viem/chains';

const PRINCIPAL = '0x7dD6523216222374253D33097C62d28B3eb4e28B';
const AGENT = '0x4aeBe9B5343415f8b32BA9E560ce1aF634e3498B';

const env = getSmartAccountsEnvironment(baseSepolia.id);
console.log('=== ERC-7710 environment Base Sepolia (84532) ===');
console.log(JSON.stringify(env, null, 2));

const client = createPublicClient({ chain: baseSepolia, transport: http() });
for (const [label, addr] of [['principal', PRINCIPAL], ['agent', AGENT]]) {
  const bal = await client.getBalance({ address: addr });
  console.log(`${label} ${addr} saldo: ${formatEther(bal)} ETH (${bal} wei)`);
}
// Verifikasi DelegationManager benar-benar live on-chain
const code = await client.getCode({ address: env.DelegationManager });
console.log(`DelegationManager ${env.DelegationManager} bytecode bytes: ${code ? (code.length - 2) / 2 : 0}`);
