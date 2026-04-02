import fetch from "node-fetch";

export async function searchRealJobs(
  input: { query: string; location?: string; page?: number; isRemote?: boolean },
  isPremium: boolean
) {
  const apiKey = process.env.JOOBLE_API_KEY;

  if (!apiKey) {
    throw new Error("JOOBLE_API_KEY fehlt");
  }

  const res = await fetch(`https://jooble.org/api/${apiKey}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      keywords: input.query,
      location: input.location || "Germany",
    }),
  });

  const data: any = await res.json();

  const jobs = (data.jobs || []).map((job: any, i: number) => ({
    id: String(job.id || i),
    title: job.title,
    company: job.company || "Unbekannt",
    location: job.location || "Deutschland",
    type: job.type || "Vollzeit",
    url: job.link,
    salary: job.salary,
    locked: false,
    match: "Live",
    why: "Dieser Job wurde live aus dem Markt gefunden.",
    strengths: ["Echter Job", "Direkter Link verfügbar"],
    risks: ["Details variieren je nach Quelle"],
    recommendation: "Nina empfiehlt, die Stelle genauer zu prüfen.",
  }));

  return jobs;
}