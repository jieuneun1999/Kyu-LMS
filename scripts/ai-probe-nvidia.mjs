import { nvidiaEmbedder } from '../src/server/ai/embeddings.ts';

const adapter = nvidiaEmbedder();
if (!adapter) throw new Error('Configure the server-only NVIDIA credential and enable embeddings for the synthetic probe.');
try {
  const passage = await adapter.embed(['In a synthetic networking lesson, a router selects the longest matching prefix.'], 'passage');
  const query = await adapter.embed(['Which prefix does a router select?'], 'query');
  console.log(JSON.stringify({ model: adapter.identity, passageDimensions: passage.vectors[0].length,
    queryDimensions: query.vectors[0].length, passagePromptTokens: passage.promptTokens, queryPromptTokens: query.promptTokens }));
} catch (error) {
  console.error(error?.message ?? 'EMBEDDING_UNAVAILABLE');
  process.exitCode = 1;
}
