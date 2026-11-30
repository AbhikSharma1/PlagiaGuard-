import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page:      { padding: 36, fontFamily: 'Helvetica', fontSize: 10 },
  header:    { borderBottomWidth: 2, borderBottomColor: '#6366f1', paddingBottom: 10, marginBottom: 16 },
  brand:     { fontSize: 20, fontWeight: 'bold', color: '#312e81' },
  subtitle:  { fontSize: 9, color: '#64748b', marginTop: 2 },
  title:     { fontSize: 14, fontWeight: 'bold', marginTop: 10 },
  meta:      { fontSize: 8, color: '#64748b', marginTop: 4 },
  card:      { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 6, padding: 12, marginBottom: 12 },
  scoreRow:  { flexDirection: 'row', alignItems: 'center' },
  bigScore:  { fontSize: 32, fontWeight: 'bold' },
  label:     { fontSize: 8, color: '#64748b', textTransform: 'uppercase', marginBottom: 4, letterSpacing: 1 },
  h2:        { fontSize: 12, fontWeight: 'bold', marginBottom: 8, marginTop: 8 },
  chunk:     { flexDirection: 'row', marginBottom: 6, paddingLeft: 6 },
  num:       { width: 22, color: '#94a3b8', fontSize: 8 },
  chunkText: { flex: 1, fontSize: 9 },
  tag:       { fontSize: 8, paddingHorizontal: 4, borderRadius: 3 },
  matched:   { fontSize: 8, color: '#64748b', marginTop: 2, paddingLeft: 22, fontStyle: 'italic' },
  footer:    { position: 'absolute', bottom: 24, left: 36, right: 36,
               fontSize: 7, color: '#94a3b8', textAlign: 'center',
               borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 6 },
});

const COLORS = {
  exact:      { text: '#b91c1c', bg: '#fef2f2', label: 'EXACT MATCH' },
  paraphrase: { text: '#c2410c', bg: '#fff7ed', label: 'PARAPHRASE' },
  original:   { text: '#15803d', bg: '#f0fdf4', label: 'ORIGINAL' },
};

export default function ReportPdfDocument({ doc }) {
  const chunks     = doc.chunks || [];
  const paragraphs = doc.paragraphChunks || [];
  const counts = {
    exact:      chunks.filter(c => c.matchType === 'exact').length,
    paraphrase: chunks.filter(c => c.matchType === 'paraphrase').length,
    original:   chunks.filter(c => c.matchType === 'original').length,
  };
  const score = doc.overallScore || 0;
  const riskColor = score >= 70 ? '#b91c1c' : score >= 40 ? '#c2410c' : '#15803d';

  const flagged = chunks.filter(c => c.matchType !== 'original');

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View fixed>
          <View style={styles.header}>
            <Text style={styles.brand}>PlagiaGuard</Text>
            <Text style={styles.subtitle}>AI-Based Plagiarism &amp; Similarity Detection — Analysis Report</Text>
          </View>
        </View>

        {/* Document info */}
        <Text style={styles.title}>{doc.originalName}</Text>
        <Text style={styles.meta}>
          Analyzed: {new Date(doc.createdAt).toLocaleString()} · Engine: Hybrid AI (MiniLM Semantic + TF-IDF + Jaccard + N-gram)
        </Text>

        {/* Scores */}
        <View style={[styles.card, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
          <View>
            <Text style={styles.label}>Similarity Score</Text>
            <Text style={[styles.bigScore, { color: riskColor }]}>{score}%</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 24 }}>
            <Text style={styles.label}>AI-Content Likelihood (heuristic)</Text>
            <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#7e22ce' }}>
              {doc.aiContentScore || 0}% — {doc.aiContentLabel || 'Not analyzed'}
            </Text>
            <Text style={{ fontSize: 7, color: '#94a3b8', marginTop: 2 }}>
              Heuristic estimate only; not a definitive classifier.
            </Text>
          </View>
        </View>

        {/* Breakdown */}
        <View style={styles.card}>
          <Text style={styles.label}>Sentence Breakdown</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text>Exact matches: <Text style={{ color: '#b91c1c', fontWeight: 'bold' }}>{counts.exact}</Text></Text>
            <Text>Paraphrases: <Text style={{ color: '#c2410c', fontWeight: 'bold' }}>{counts.paraphrase}</Text></Text>
            <Text>Original: <Text style={{ color: '#15803d', fontWeight: 'bold' }}>{counts.original}</Text></Text>
            <Text>Total: {chunks.length} sentences</Text>
          </View>
        </View>

        {/* Flagged content */}
        <Text style={styles.h2}>Flagged Passages ({flagged.length})</Text>
        {flagged.length === 0 && <Text style={{ fontSize: 9, color: '#64748b' }}>No plagiarised passages detected.</Text>}
        {flagged.map(c => {
          const color = COLORS[c.matchType];
          return (
            <View key={c.index} style={{ marginBottom: 10 }}>
              <View style={styles.chunk}>
                <Text style={styles.num}>#{c.index + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.chunkText, { color: color.text }]}>{c.text}</Text>
                  <Text style={styles.matched}>
                    {c.similarityScore}% match
                    {c.matchedSource ? ` · Source: ${c.matchedSource}` : ''}
                    {c.matchedText ? ` · "${c.matchedText.slice(0, 140)}${c.matchedText.length > 140 ? '…' : ''}"` : ''}
                  </Text>
                </View>
                <Text style={[styles.tag, { color: color.text, backgroundColor: color.bg }]}>{color.label}</Text>
              </View>
            </View>
          );
        })}

        {/* Paragraph summary */}
        {paragraphs.length > 0 && (
          <Text style={{ fontSize: 8, color: '#64748b', marginTop: 12, break: true }}>
            Paragraphs analyzed: {paragraphs.length} · Flagged: {paragraphs.filter(p => p.matchType !== 'original').length}
          </Text>
        )}

        <View style={styles.footer} fixed>
          PlagiaGuard — B.Tech AIML Major Project · Scores are computed from actual document analysis. Generated {new Date().toLocaleString()}
        </View>
      </Page>
    </Document>
  );
}
