export async function submit(proposal) {
  const txId = proposal.getTransactionId();
  try {
    const tx = await proposal.endorse();
    const submitted = await tx.submit();
    const status = await submitted.getStatus();
    if (!status.successful) return { txId, valid: false, code: status.code };
    return {
      txId,
      valid: true,
      block: String(status.blockNumber),
      result: JSON.parse(Buffer.from(submitted.getResult()).toString())
    };
  } catch (error) {
    error.txId = txId;
    throw error;
  }
}
