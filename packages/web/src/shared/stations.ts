import type { Station } from "@office/core";

/** The radio's buttons, one for each mood. All of them are free, and come over in a form that every browser plays. */
export const PRESETS: { mood: string; station: Station }[] = [
  ["Lo-fi", "Hunter.FM Lo-Fi", "Brazil", "https://live.hunter.fm/lofi_normal"],
  ["Chill", "Radio Paradise Mellow", "USA", "https://stream.radioparadise.com/mellow-128"],
  ["Jazz", "Radio Swiss Jazz", "Switzerland", "https://stream.srg-ssr.ch/srgssr/rsj/aac/192"],
  ["Classical", "Radio Swiss Classic", "Switzerland", "https://stream.srg-ssr.ch/srgssr/rsc_de/aac/192"],
  ["Rock", "Radio Paradise Rock", "USA", "https://stream.radioparadise.com/rock-128"],
  ["Indie", "KEXP Seattle", "USA", "https://kexp.streamguys1.com/kexp160.aac"],
  ["Funk", "Funky Radio", "Italy", "https://funkyradio.streamingmedia.it/audio.aac"],
  ["Hip-hop", "FIP Hip-Hop", "France", "https://icecast.radiofrance.fr/fiphiphop-hifi.aac"],
  ["Electronic", "FIP Electro", "France", "https://icecast.radiofrance.fr/fipelectro-hifi.aac"],
  ["Country", "America's Country", "USA", "https://ais-sa2.cdnstream1.com/1976_128.mp3"],
  ["Film music", "Klassik Radio Movie", "Germany", "https://live.streams.klassikradio.de/klassikradio-movie"],
  ["Christmas", "Christmas FM", "Finland", "https://xmas-node1.zip.wf/live.aac"],
].map(([mood, name, country, stream]) => ({ mood: mood!, station: { id: stream!, name: name!, about: `${mood} · ${country}`, stream: stream! } }));
