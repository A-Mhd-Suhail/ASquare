/** Sends a marked AI answer to the person running the app. False when it did not arrive. */
export async function sendReport(report: { title: string; question: string; answer: string }): Promise<boolean> {
  try {
    const response = await fetch('/api/report', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: report.title.slice(0, 400), question: report.question.slice(0, 2000), answer: report.answer.slice(0, 8000) }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
