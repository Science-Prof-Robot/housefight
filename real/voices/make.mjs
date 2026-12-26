// Records every line and effect in lines.json with ElevenLabs into ../assets/sound/. Skips what is there.
// ELEVENLABS_API_KEY=... node make.mjs MAX_VOICE_ID MIA_VOICE_ID
import fs from 'fs'
const [max, mia] = process.argv.slice(2), here = new URL('.', import.meta.url).pathname, L = JSON.parse(fs.readFileSync(here + 'lines.json')), out = here + '../assets/sound/', key = process.env.ELEVENLABS_API_KEY || 'none'
fs.mkdirSync(out, { recursive: true })
const post = async (path, body, file) => {
  if (fs.existsSync(file)) return
  const r = await fetch('https://api.elevenlabs.io/v1/' + path, { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw Error(`${file}: ${r.status} ${await r.text()}`)
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); console.log(file.split('/').pop())
}
const jobs = []
for (const [n, id] of [['max', max], ['mia', mia]]) for (const [sort, all] of Object.entries(L[n])) all.forEach((text, i) => jobs.push([`text-to-speech/${id}?output_format=mp3_44100_96`, { text, model_id: 'eleven_v3', voice_settings: { stability: 0 } }, `${out}${n}_${sort}_${i + 1}.mp3`]))
for (const [k, [text, duration_seconds]] of Object.entries(L.effects)) jobs.push(['sound-generation?output_format=mp3_44100_96', { text, duration_seconds, prompt_influence: .6 }, `${out}${k}.mp3`])
await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift());) await post(...j) }))
