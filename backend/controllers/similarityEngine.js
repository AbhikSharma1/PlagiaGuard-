/**
 * PlagiaGuard Hybrid Similarity Engine v2
 * Semantic:  Transformers.js  all-MiniLM-L6-v2  (local ONNX, no API key needed)
 * Lexical:   TF-IDF cosine  +  Jaccard  +  3-gram  +  exact-phrase
 * Weights:   semantic 50%  |  tfidf-cosine 20%  |  jaccard 15%  |  ngram 10%  |  exact 5%
 */

'use strict';

const natural = require('natural');
const { pipeline, env } = require('@huggingface/transformers');
const path = require('path');

// ─── Model caching ───────────────────────────────────────────────────────────
// Store downloaded model weights inside the backend folder so they persist
env.cacheDir = path.join(__dirname, '..', '.cache', 'transformers');
env.allowRemoteModels = true;

let _embedder = null;
let _embedderLoading = null;

async function getEmbedder() {
  if (_embedder) return _embedder;
  if (_embedderLoading) return _embedderLoading; // prevent duplicate downloads
  _embedderLoading = (async () => {
    console.log('[PlagiaGuard] Loading all-MiniLM-L6-v2 …');
    const embedder = await pipeline(
      'feature-extraction',
      'Xenova/all-MiniLM-L6-v2',
      { dtype: 'q8' }           // 8-bit quantised — ~22 MB, fast on CPU
    );
    _embedder = embedder;
    _embedderLoading = null;
    console.log('[PlagiaGuard] Embedding model ready.');
    return embedder;
  })();
  return _embedderLoading;
}

// Warm up model at startup (non-blocking)
getEmbedder().catch(e => console.warn('[PlagiaGuard] Model warmup failed:', e.message));

// ─── Embedding helpers ────────────────────────────────────────────────────────

/**
 * Returns a normalised float[] embedding for one text string.
 * Uses mean pooling over token embeddings.
 */
async function getEmbedding(text) {
  const embedder = await getEmbedder();
  const output = await embedder(text, { pooling: 'mean', normalize: true });
  // output.data is a Float32Array; convert to plain Array for JSON/Mongo storage
  return Array.from(output.data);
}

/**
 * Embeds an array of texts sequentially to avoid OOM on cheap hardware.
 */
async function getEmbeddingsBatch(texts) {
  try {
    const embeddings = [];
    for (const text of texts) {
      embeddings.push(await getEmbedding(text));
    }
    return embeddings;
  } catch (e) {
    console.warn('[PlagiaGuard] Semantic embeddings unavailable, using lexical-only mode:', e.message);
    return null; // caller falls back to lexical-only similarity
  }
}

// ─── Lexical helpers ─────────────────────────────────────────────────────────

function tokenize(text) {
  return new natural.WordTokenizer()
    .tokenize(text.toLowerCase())
    .filter(t => t.length > 2);
}

/** Jaccard on token bags */
function jaccardSimilarity(a, b) {
  const setA = new Set(tokenize(a));
  const setB = new Set(tokenize(b));
  if (!setA.size && !setB.size) return 0;
  const intersection = [...setA].filter(x => setB.has(x)).length;
  return intersection / new Set([...setA, ...setB]).size;
}

/** N-gram overlap (default trigrams) */
function ngramSimilarity(a, b, n = 3) {
  const ngrams = str => {
    const toks = tokenize(str);
    const s = new Set();
    for (let i = 0; i <= toks.length - n; i++) s.add(toks.slice(i, i + n).join(' '));
    return s;
  };
  const nA = ngrams(a);
  const nB = ngrams(b);
  if (!nA.size && !nB.size) return 0;
  return [...nA].filter(x => nB.has(x)).length / Math.max(nA.size, nB.size);
}

/** Exact / near-exact phrase */
function exactPhraseScore(a, b) {
  const norm = s => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  const na = norm(a), nb = norm(b);
  if (na === nb) return 1;
  if (na.length > 30 && nb.includes(na)) return 0.95;
  if (nb.length > 30 && na.includes(nb)) return 0.95;
  return 0;
}

/** Cosine similarity between two float vectors */
function cosineSimilarity(a, b) {
  let dot = 0, mA = 0, mB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    mA  += a[i] * a[i];
    mB  += b[i] * b[i];
  }
  return (!mA || !mB) ? 0 : dot / (Math.sqrt(mA) * Math.sqrt(mB));
}

// ─── TF-IDF cosine ────────────────────────────────────────────────────────────

/**
 * Build a TF-IDF vector for one document given a fixed vocabulary.
 * vocab: Map<term, idf_weight>
 */
function tfidfVector(text, vocab) {
  const toks = tokenize(text);
  const tf = {};
  toks.forEach(t => { tf[t] = (tf[t] || 0) + 1; });
  const vec = [];
  for (const [term, idf] of vocab) {
    vec.push((tf[term] || 0) / (toks.length || 1) * idf);
  }
  return vec;
}

/**
 * Build a simple IDF map from two texts.
 */
function buildVocab(a, b) {
  const docA = new Set(tokenize(a));
  const docB = new Set(tokenize(b));
  const all  = new Set([...docA, ...docB]);
  const vocab = new Map();
  for (const term of all) {
    const df = (docA.has(term) ? 1 : 0) + (docB.has(term) ? 1 : 0);
    vocab.set(term, Math.log(3 / (df + 1)) + 1); // smooth IDF, 2 docs
  }
  return vocab;
}

function tfidfCosineSimilarity(a, b) {
  const vocab = buildVocab(a, b);
  const vA = tfidfVector(a, vocab);
  const vB = tfidfVector(b, vocab);
  return cosineSimilarity(vA, vB);
}

// ─── Hybrid score ─────────────────────────────────────────────────────────────
// Weights: semantic 50 | tfidf 20 | jaccard 15 | ngram 10 | exact 5

function hybridScore(semanticScore, chunkText, refText) {
  const exact = exactPhraseScore(chunkText, refText);
  if (exact >= 0.95) return 1.0; // short-circuit on verbatim match

  const tfidf   = tfidfCosineSimilarity(chunkText, refText);
  const jaccard = jaccardSimilarity(chunkText, refText);
  const ngram   = ngramSimilarity(chunkText, refText);

  return (
    semanticScore * 0.50 +
    tfidf         * 0.20 +
    jaccard       * 0.15 +
    ngram         * 0.10 +
    exact         * 0.05
  );
}

// ─── Text splitting ───────────────────────────────────────────────────────────

/** Sentence-level split (>20 chars) */
function splitIntoChunks(text) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 20);
}

/** Paragraph-level split (by blank lines, >50 chars) */
function splitIntoParagraphs(text) {
  return text
    .split(/\n{2,}/)
    .map(s => s.replace(/\s+/g, ' ').trim())
    .filter(s => s.length > 50);
}

// ─── Categorisation ───────────────────────────────────────────────────────────

function categorize(score) {
  if (score >= 0.90) return 'exact';
  if (score >= 0.58) return 'paraphrase';
  return 'original';
}

// ─── Chunk analysis ───────────────────────────────────────────────────────────

/**
 * Embeds newChunks locally, then compares against pre-stored refChunks.
 * refChunks: [{ text, embedding: number[], source }]
 * If a refChunk has no stored embedding it is skipped (graceful degradation).
 */
async function analyzeChunks(chunks, refChunks) {
  if (!chunks.length) return [];

  const embeddings = await getEmbeddingsBatch(chunks);
  const validRefs  = refChunks.filter(r => r.embedding && r.embedding.length > 0);

  return chunks.map((chunk, i) => {
    let bestScore = 0, bestSource = null, bestRefText = '';

    if (validRefs.length) {
      for (const ref of validRefs) {
        // Semantic score: real cosine of embeddings, or lexical composite fallback
        const semantic = embeddings
          ? cosineSimilarity(embeddings[i], ref.embedding)
          : Math.max(tfidfCosineSimilarity(chunk, ref.text), jaccardSimilarity(chunk, ref.text));
        const hybrid = semantic === null ? 0 : hybridScore(semantic, chunk, ref.text);
        if (hybrid > bestScore) {
          bestScore   = hybrid;
          bestSource  = ref.source;
          bestRefText = ref.text;
        }
      }
    }

    const matchType = categorize(bestScore);
    return {
      text:            chunk,
      index:           i,
      similarityScore: Math.round(bestScore * 100),
      matchType,
      matchedSource:   matchType !== 'original' ? bestSource  : null,
      matchedText:     matchType !== 'original' ? bestRefText : null,
      embedding:       embeddings ? embeddings[i] : [],
    };
  });
}

/** Overall plagiarism score = % of flagged chunks */
function calcOverallScore(analyzedChunks) {
  if (!analyzedChunks.length) return 0;
  const flagged = analyzedChunks.filter(c => c.matchType !== 'original').length;
  return Math.round((flagged / analyzedChunks.length) * 100);
}

// ─── Paragraph-level analysis ────────────────────────────────────────────────

/**
 * Returns paragraph-level analysis in the same format as chunk analysis.
 * paragraphRefs: same shape as refChunks but built from paragraphs.
 */
async function analyzeParagraphs(text, paragraphRefs) {
  const paragraphs = splitIntoParagraphs(text);
  if (!paragraphs.length) return [];
  return analyzeChunks(paragraphs, paragraphRefs);
}

// ─── AI-content heuristic ─────────────────────────────────────────────────────
/**
 * Estimates AI-generated content likelihood using linguistic heuristics.
 * Returns { score 0-100, label, disclaimer }.
 * NOT a classifier — results are indicative only.
 */
function estimateAIContent(text) {
  const sentences = splitIntoChunks(text);
  if (sentences.length < 3) return { score: 0, label: 'Insufficient text', disclaimer: true };

  let score = 0;

  // 1. Uniform sentence length (AI tends to write consistent-length sentences)
  const lengths  = sentences.map(s => s.split(' ').length);
  const avg      = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variance = lengths.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / lengths.length;
  if (variance < 15) score += 25;
  else if (variance < 30) score += 10;

  // 2. Passive-voice density
  const passiveMatches = text.match(/\b(is|are|was|were|be|been|being)\s+\w+ed\b/gi) || [];
  const passiveRatio   = passiveMatches.length / sentences.length;
  if (passiveRatio > 0.4) score += 20;
  else if (passiveRatio > 0.2) score += 10;

  // 3. AI transition/filler phrase density
  const fillers = [
    'furthermore', 'moreover', 'in conclusion', 'it is important to note',
    'it is worth noting', 'in summary', 'to summarize', 'in addition',
    'as a result', 'therefore', 'consequently', 'it should be noted',
    'this ensures', 'this allows', 'this enables', 'plays a crucial role',
    'it is essential', 'it is crucial', 'overall', 'in this context',
    'it can be seen', 'it is clear that', 'it is evident', 'needless to say',
    'in the context of', 'with respect to', 'with regard to',
  ];
  const lower       = text.toLowerCase();
  const fillerCount = fillers.filter(f => lower.includes(f)).length;
  score += Math.min(fillerCount * 5, 30);

  // 4. First-person pronoun scarcity
  const firstPerson = (text.match(/\b(I|my|me|we|our|us)\b/g) || []).length;
  if (firstPerson === 0) score += 15;
  else if (firstPerson < 3) score += 5;

  // 5. Type-token ratio (vocabulary richness)
  const toks   = tokenize(text);
  const ttr    = toks.length > 0 ? new Set(toks).size / toks.length : 0;
  if (ttr < 0.5) score += 15;
  else if (ttr < 0.65) score += 5;

  // 6. Excessive hedging / epistemic phrases
  const hedges = ['it appears', 'it seems', 'one might argue', 'one could argue',
    'it may be', 'it could be', 'arguably', 'potentially', 'conceivably'];
  const hedgeCount = hedges.filter(h => lower.includes(h)).length;
  score += Math.min(hedgeCount * 4, 16);

  const clamped = Math.min(score, 100);
  const label   = clamped >= 70 ? 'Likely AI-Generated'
                : clamped >= 40 ? 'Possibly AI-Assisted'
                :                 'Likely Human-Written';

  return {
    score:      clamped,
    label,
    disclaimer: 'Heuristic estimate only. Not a definitive classifier.',
  };
}

module.exports = {
  // Core
  getEmbedding,
  getEmbeddingsBatch,
  cosineSimilarity,
  hybridScore,
  tfidfCosineSimilarity,
  jaccardSimilarity,
  ngramSimilarity,
  exactPhraseScore,
  // Text splitting
  splitIntoChunks,
  splitIntoParagraphs,
  // Analysis
  analyzeChunks,
  analyzeParagraphs,
  calcOverallScore,
  // AI content
  estimateAIContent,
};
