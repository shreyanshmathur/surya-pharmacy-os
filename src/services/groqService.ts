import { ClassifiedMedicine } from '../data/types';

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;

export interface DailyTask {
  priority: 'High' | 'Medium' | 'Low';
  category: 'Reorder' | 'Expiry' | 'Leakage' | 'Supplier' | 'Review';
  task: string;
  medicine: string | null;
}

export interface AISummary {
  executiveSummary: string;
  topReorderRisks: string[];
  topExpiryRisks: string[];
  topLeakageOpportunities: string[];
  supplierSummary: string;
  pharmacyManagerActions: string[];
  leadershipActions: string[];
  generatedAt: string;
}

function buildPrompt(medicines: ClassifiedMedicine[]): string {
  const critical = medicines.filter(m => m.actionStatus === 'Critical Stock-out Risk').length;
  const reorderThisWeek = medicines.filter(m => m.actionStatus === 'Reorder This Week').length;
  const nearExpiry = medicines.filter(m => m.actionStatus === 'Near-expiry Risk').length;
  const totalReorderValue = medicines.reduce((sum, m) => sum + m.suggestedOrderValue, 0);
  const totalExpiryRisk = medicines.reduce((sum, m) => sum + m.expiryRiskValue, 0);

  const topReorder = medicines
    .filter(m => ['Critical Stock-out Risk', 'Reorder This Week'].includes(m.actionStatus))
    .sort((a, b) => b.actionPriorityScore - a.actionPriorityScore)
    .slice(0, 5)
    .map(m => `${m.name} (${m.abcClass}${m.xyzClass}, ${m.daysOfCover} days cover, lead time ${m.avgSupplierLeadTimeDays}d, forecast 30d: ${m.forecast30} units)`);

  const topExpiry = medicines
    .filter(m => m.expiryRiskValue > 0)
    .sort((a, b) => b.expiryRiskValue - a.expiryRiskValue)
    .slice(0, 5)
    .map(m => `${m.name} (₹${m.expiryRiskValue.toLocaleString('en-IN')}, expires ${m.batchExpiryDate}, ${m.movementClass})`);

  const topLeakage = medicines
    .sort((a, b) => {
      const la = (b.forecast30 / Math.max(1, b.forecast30 * b.prescriptionToSaleConversion)) - 1;
      const lb = (a.forecast30 / Math.max(1, a.forecast30 * a.prescriptionToSaleConversion)) - 1;
      return la - lb;
    })
    .slice(0, 5)
    .map(m => {
      const gap = Math.round(m.forecast30 / Math.max(0.01, m.prescriptionToSaleConversion) - m.forecast30);
      const revenue = gap * m.mrp;
      return `${m.name} (conversion: ${Math.round(m.prescriptionToSaleConversion * 100)}%, estimated 30-day leakage: ${gap} units, ₹${revenue.toLocaleString('en-IN')})`;
    });

  const supplierGroups: Record<string, { count: number; value: number }> = {};
  medicines.filter(m => m.suggestedOrderValue > 0).forEach(m => {
    if (!supplierGroups[m.supplierName]) supplierGroups[m.supplierName] = { count: 0, value: 0 };
    supplierGroups[m.supplierName].count++;
    supplierGroups[m.supplierName].value += m.suggestedOrderValue;
  });
  const supplierText = Object.entries(supplierGroups)
    .sort((a, b) => b[1].value - a[1].value)
    .slice(0, 5)
    .map(([s, d]) => `${s}: ${d.count} items, ₹${d.value.toLocaleString('en-IN')}`)
    .join('; ');

  const fastMoving = medicines.filter(m => m.movementClass === 'Fast').length;
  const slowMoving = medicines.filter(m => m.movementClass === 'Slow').length;
  const nonMoving = medicines.filter(m => m.movementClass === 'Non-moving').length;
  const classA = medicines.filter(m => m.abcClass === 'A').length;
  const classAZ = medicines.filter(m => m.combinedClass === 'AZ').length;

  return `You are a hospital pharmacy operations analyst. Generate an executive-level inventory summary for General Healthcare pharmacy (pediatric and maternity focus). Use Indian rupees and be direct, data-driven, and actionable.

PHARMACY DATA SUMMARY (mock anonymized data):
- Total medicines tracked: ${medicines.length}
- Critical stock-out risk: ${critical} medicines
- Reorder this week: ${reorderThisWeek} medicines
- Near-expiry risk: ${nearExpiry} medicines
- Total suggested reorder value: ₹${totalReorderValue.toLocaleString('en-IN')}
- Total expiry risk value: ₹${totalExpiryRisk.toLocaleString('en-IN')}
- Fast-moving medicines: ${fastMoving}
- Slow-moving medicines: ${slowMoving}
- Non-moving medicines: ${nonMoving}
- Class A medicines: ${classA}
- High-risk AZ medicines (high-value, unpredictable): ${classAZ}
- Average pharmacy retention (prescription conversion): ${Math.round(medicines.reduce((s, m) => s + m.prescriptionToSaleConversion, 0) / medicines.length * 100)}%

TOP REORDER PRIORITIES:
${topReorder.map((r, i) => `${i + 1}. ${r}`).join('\n')}

TOP EXPIRY RISKS:
${topExpiry.map((r, i) => `${i + 1}. ${r}`).join('\n')}

TOP PRESCRIPTION LEAKAGE OPPORTUNITIES:
${topLeakage.map((r, i) => `${i + 1}. ${r}`).join('\n')}

SUPPLIER PROCUREMENT SUMMARY (pending orders):
${supplierText}

Generate a structured JSON response with these exact keys:
{
  "executiveSummary": "3-4 sentence summary for the CMO/hospital leadership",
  "topReorderRisks": ["5 specific medicine reorder recommendations"],
  "topExpiryRisks": ["5 specific expiry risk actions"],
  "topLeakageOpportunities": ["5 prescription leakage capture recommendations"],
  "supplierSummary": "2-3 sentence supplier procurement summary",
  "pharmacyManagerActions": ["5 immediate actions for pharmacy manager"],
  "leadershipActions": ["4 strategic actions for hospital leadership"]
}

Be specific, use numbers, and sound like a healthcare operations analyst. Do NOT include patient data.`;
}

function buildTaskPrompt(medicines: ClassifiedMedicine[]): string {
  const critical = medicines
    .filter(m => m.actionStatus === 'Critical Stock-out Risk')
    .sort((a, b) => b.actionPriorityScore - a.actionPriorityScore)
    .slice(0, 5)
    .map(m => `${m.name} (${m.daysOfCover}d cover, lead ${m.avgSupplierLeadTimeDays}d)`);

  const reorder = medicines
    .filter(m => m.actionStatus === 'Reorder This Week')
    .slice(0, 4)
    .map(m => `${m.name} (${m.daysOfCover}d)`);

  const expiry30 = medicines
    .filter(m => {
      const d = Math.floor((new Date(m.batchExpiryDate).getTime() - Date.now()) / 86400000);
      return d <= 30 && m.expiryRiskValue > 0;
    })
    .slice(0, 3)
    .map(m => `${m.name} (₹${m.expiryRiskValue.toLocaleString('en-IN')})`);

  const leakage = [...medicines]
    .sort((a, b) => {
      const la = (a.forecast30 / Math.max(0.01, a.prescriptionToSaleConversion)) - a.forecast30;
      const lb = (b.forecast30 / Math.max(0.01, b.prescriptionToSaleConversion)) - b.forecast30;
      return lb - la;
    })
    .slice(0, 3)
    .map(m => `${m.name} (${Math.round(m.prescriptionToSaleConversion * 100)}% capture)`);

  return `Hospital pharmacy operations AI for General Healthcare (pediatric & maternity). Generate exactly 8 specific daily action tasks for the pharmacy manager today.

CURRENT STATUS:
- Critical stock-outs: ${critical.join('; ') || 'None'}
- Reorder this week: ${reorder.join('; ') || 'None'}
- Expiring in 30 days: ${expiry30.join('; ') || 'None'}
- Top leakage: ${leakage.join('; ')}

Return a JSON array only, no other text:
[{"priority":"High","category":"Reorder","task":"exact specific action with medicine name and quantity","medicine":"medicine name or null"}]

Rules: mix all 5 categories, use medicine names from the data, be specific with numbers, sound like a pharmacist.`;
}

export async function generateDailyTasks(medicines: ClassifiedMedicine[]): Promise<DailyTask[]> {
  if (!GROQ_API_KEY) throw new Error('GROQ_API_KEY_MISSING');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  let response: Response;
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [
          { role: 'system', content: 'Return valid JSON arrays only. No markdown fences, no extra text.' },
          { role: 'user', content: buildTaskPrompt(medicines) },
        ],
        temperature: 0.4,
        max_tokens: 900,
      }),
    });
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') throw new Error('Task generation timed out.');
    throw new Error(`Network error: ${err.message}`);
  }
  clearTimeout(timeoutId);

  if (!response.ok) throw new Error(`Groq API error: ${response.status}`);

  const data = await response.json();
  let content = (data.choices[0]?.message?.content || '[]').trim();
  if (content.startsWith('```')) {
    content = content.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
  }
  try {
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export async function generateAISummary(medicines: ClassifiedMedicine[]): Promise<AISummary> {
  if (!GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY_MISSING');
  }

  const prompt = buildPrompt(medicines);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  let response: Response;
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    signal: controller.signal,
    headers: {
      'Authorization': `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: 'You are a hospital pharmacy operations analyst. Always respond with valid JSON only, no markdown code blocks, no extra text.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 2000,
    }),
  });
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error('AI request timed out after 30 seconds. Please try again.');
    }
    throw new Error(`Network error: ${err.message}`);
  }

  clearTimeout(timeoutId);

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Groq API error: ${response.status} - ${err}`);
  }

  const data = await response.json();
  const content = data.choices[0]?.message?.content || '{}';

  let cleaned = content.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
  }

  let parsed: AISummary;
  try {
    parsed = JSON.parse(cleaned) as AISummary;
  } catch {
    throw new Error(`AI returned malformed JSON. Raw response: ${cleaned.slice(0, 200)}`);
  }

  // Validate required fields exist
  if (!parsed.executiveSummary || !Array.isArray(parsed.topReorderRisks)) {
    throw new Error('AI response is missing required fields. Please try again.');
  }

  parsed.generatedAt = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  return parsed;
}

/* ── Chat Copilot ─────────────────────────────────────────────────────────── */

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

function buildChatContext(medicines: ClassifiedMedicine[]): string {
  const critical = medicines.filter(m => m.actionStatus === 'Critical Stock-out Risk');
  const reorder  = medicines.filter(m => m.actionStatus === 'Reorder This Week');
  const expiry30 = medicines.filter(m => {
    const d = Math.floor((new Date(m.batchExpiryDate).getTime() - Date.now()) / 86400000);
    return d <= 30 && m.expiryRiskValue > 0;
  });
  const totalOrderValue   = medicines.reduce((s, m) => s + m.suggestedOrderValue, 0);
  const totalExpiryRisk   = medicines.reduce((s, m) => s + m.expiryRiskValue, 0);
  const avgConversion     = medicines.reduce((s, m) => s + m.prescriptionToSaleConversion, 0) / medicines.length;

  const top10 = [...medicines]
    .sort((a, b) => b.actionPriorityScore - a.actionPriorityScore)
    .slice(0, 10)
    .map(m => `  • ${m.name} [${m.combinedClass}, ${m.actionStatus}, ${m.daysOfCover}d cover, score ${m.actionPriorityScore}]`);

  const suppliers = Object.entries(
    medicines.filter(m => m.suggestedOrderValue > 0).reduce((acc, m) => {
      if (!acc[m.supplierName]) acc[m.supplierName] = 0;
      acc[m.supplierName] += m.suggestedOrderValue;
      return acc;
    }, {} as Record<string, number>)
  ).sort((a, b) => b[1] - a[1]).slice(0, 5)
   .map(([s, v]) => `  • ${s}: ₹${v.toLocaleString('en-IN')}`);

  return `You are the AI Copilot for General Healthcare pharmacy (pediatric & maternity focus).
You have real-time access to the pharmacy inventory data below. Be specific, use exact medicine names and ₹ values.
Answer concisely (3–6 sentences) unless the user asks for a list or detailed breakdown.

=== LIVE INVENTORY SNAPSHOT (${new Date().toLocaleDateString('en-IN')}) ===
Total medicines tracked: ${medicines.length}
Critical stock-out risk: ${critical.length} medicines
Reorder this week: ${reorder.length} medicines
Expiring in 30 days: ${expiry30.length} medicines
Total suggested reorder value: ₹${totalOrderValue.toLocaleString('en-IN')}
Total expiry risk value: ₹${totalExpiryRisk.toLocaleString('en-IN')}
Average prescription-to-sale conversion: ${Math.round(avgConversion * 100)}%
Fast-moving: ${medicines.filter(m => m.movementClass === 'Fast').length} | Slow: ${medicines.filter(m => m.movementClass === 'Slow').length} | Non-moving: ${medicines.filter(m => m.movementClass === 'Non-moving').length}
Class A (high-value): ${medicines.filter(m => m.abcClass === 'A').length} | AZ (high-risk): ${medicines.filter(m => m.combinedClass === 'AZ').length}

Critical stock-outs: ${critical.slice(0, 5).map(m => m.name).join(', ') || 'None'}
Reorder this week: ${reorder.slice(0, 5).map(m => `${m.name} (${m.daysOfCover}d)`).join(', ') || 'None'}
Near-expiry (30d): ${expiry30.slice(0, 5).map(m => `${m.name} (₹${m.expiryRiskValue.toLocaleString('en-IN')})`).join(', ') || 'None'}

Top 10 priority medicines:
${top10.join('\n')}

Top suppliers by pending order value:
${suppliers.join('\n')}

Remember: this is mock/synthetic data for the PoC. Do NOT recommend real clinical decisions.`;
}

export async function chatWithPharmacyData(
  messages: ChatMessage[],
  medicines: ClassifiedMedicine[],
): Promise<string> {
  if (!GROQ_API_KEY) throw new Error('GROQ_API_KEY_MISSING');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  let response: Response;
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: buildChatContext(medicines) },
          ...messages,
        ],
        temperature: 0.5,
        max_tokens: 600,
      }),
    });
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') throw new Error('Request timed out. Please try again.');
    throw new Error(`Network error: ${err.message}`);
  }
  clearTimeout(timeoutId);

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API error ${response.status}: ${errText.slice(0, 100)}`);
  }

  const data = await response.json();
  return data.choices[0]?.message?.content ?? 'Sorry, I could not generate a response.';
}
