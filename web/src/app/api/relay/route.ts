/**
 * Relayer: finishes a cross-chain payment on Stellar.
 *
 * The buyer's browser sends Circle's signed message here; we call the Rillo
 * contract's `settle_cctp` and pay the Stellar network fee (a fraction of a
 * cent). The relayer key holds only XLM for fees and never touches USDC:
 * the contract mints and splits in the same call, and anyone could submit
 * the same transaction.
 */
import { Keypair, TransactionBuilder, BASE_FEE, Contract, rpc, xdr } from "@stellar/stellar-sdk";
import { RILLO_CONTRACT, STELLAR } from "@/lib/config";
import { explainError } from "@/lib/rillo";

const hex = (s: unknown) => typeof s === "string" && /^0x[0-9a-fA-F]+$/.test(s) && s.length < 4000;

export async function POST(req: Request) {
  const secret = process.env.RELAYER_SECRET;
  if (!secret) {
    return Response.json(
      { error: "The relayer isn't configured on this server (RELAYER_SECRET is missing)." },
      { status: 503 },
    );
  }
  let body: { message?: unknown; attestation?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Send JSON with message and attestation." }, { status: 400 });
  }
  if (!hex(body.message) || !hex(body.attestation)) {
    return Response.json({ error: "message and attestation must be 0x-prefixed hex." }, { status: 400 });
  }

  const server = new rpc.Server(STELLAR.rpc);
  const relayer = Keypair.fromSecret(secret);
  const toBytes = (h: string) => xdr.ScVal.scvBytes(Buffer.from(h.slice(2), "hex"));

  try {
    const account = await server.getAccount(relayer.publicKey());
    const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: STELLAR.passphrase })
      .addOperation(
        new Contract(RILLO_CONTRACT).call(
          "settle_cctp",
          toBytes(body.message as string),
          toBytes(body.attestation as string),
        ),
      )
      .setTimeout(60)
      .build();
    const prepared = await server.prepareTransaction(tx);
    prepared.sign(relayer);
    const sent = await server.sendTransaction(prepared);
    if (sent.status === "ERROR") throw new Error("The network refused the settle transaction.");
    for (let i = 0; i < 30; i++) {
      const got = await server.getTransaction(sent.hash);
      if (got.status === rpc.Api.GetTransactionStatus.SUCCESS) return Response.json({ hash: sent.hash });
      if (got.status === rpc.Api.GetTransactionStatus.FAILED)
        return Response.json({ error: "Settle failed on-chain.", hash: sent.hash }, { status: 502 });
      await new Promise((r) => setTimeout(r, 1500));
    }
    return Response.json({ hash: sent.hash, pending: true });
  } catch (e) {
    const msg = String(e);
    if (/nonce|already|used/i.test(msg)) {
      return Response.json({ error: "This payment was already settled." }, { status: 409 });
    }
    return Response.json({ error: explainError(e) }, { status: 502 });
  }
}
