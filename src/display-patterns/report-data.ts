export const fieldReport = [
  { title: 'Overview', text: 'After three mornings of trail checks, the north path is consistently clear at opening. The south crossing needs additional drainage before the next group arrives.', evidence: 'Field inspection notes, 12–18 November.',
    records: [['12 Nov · north gate', 'Open at 08:00; water drained overnight.'], ['15 Nov · south crossing', 'Standing water beside the eastern approach.'], ['18 Nov · north gate', 'Clear at first crew arrival.']] },
  { title: 'What changed', text: 'Moving the briefing to the north gate had the largest measurable impact. The median wait at the trailhead fell from 14 to 8 minutes.', evidence: 'Seven volunteer sign-in records.',
    records: [[10, 6], [11, 7], [13, 8], [14, 8], [14, 9], [15, 9], [16, 10]].map(([before, after], i) => [`Arrival ${i + 1}`, `${before} min before · ${after} min after`]) },
  { title: 'Recommended work', text: 'Open the north gate first, put radio batteries by the entrance, and ask the next crew to record a photo of the south approach.', evidence: 'Equipment trial and crew interview.',
    records: [['Battery issue desk', 'The crew saved a second trip when charged packs were kept by the radios.'], ['South approach', 'Next crew to photograph the eastern bank before moving barriers.']] },
]
export const fieldReportText = '# Trail station response times\n\n' + fieldReport.map(section =>
  `## ${section.title}\n\n${section.text}\n\nSource: ${section.evidence}\n` + section.records.map(([label, entry]) => `- ${label}: ${entry}`).join('\n')).join('\n\n')
const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const printableReport = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Trail station response times</title>
<style>@page{size:A4;margin:20mm}body{font:16px/1.6 system-ui,sans-serif;color:#1d3330;margin:3rem auto;max-width:45rem;padding:0 1rem}h1,h2{line-height:1.15}h1{font-size:2.4rem}h2{margin-top:2rem}header{border-bottom:2px solid #246255}small,caption{color:#345d53}table{width:100%;border-collapse:collapse;margin-bottom:1rem}header,table,tr{break-inside:avoid}th,td{border-bottom:1px solid #d3dcd7;padding:.35rem;text-align:left;vertical-align:top}th{width:36%}@media print{body{margin:0;padding:0;max-width:none}}</style>
<header><small>Fieldwork · Operations analysis</small><h1>Trail station response times</h1><p>Seven volunteer arrivals · Median wait decreased from 14 to 8 minutes.</p></header>
${fieldReport.map((section, index) => `<section><h2>${escape(section.title)}</h2><p>${escape(section.text)}</p><p><strong>Source ${index + 1}.</strong> ${escape(section.evidence)}</p><table><tbody>${section.records.map(([label, entry]) => `<tr><th scope="row">${escape(label)}</th><td>${escape(entry)}</td></tr>`).join('')}</tbody></table></section>`).join('')}</html>`
