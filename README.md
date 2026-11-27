# Turkey Run — Midnight Corn Maze

[![make.fun](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/c/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/wantorieta15/turkey-run-game-akun2/rank.svg)](https://make.fun/c/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/wantorieta15/turkey-run-game-akun2/reward.svg)](https://make.fun/c/turkey-run-game-01)

Game kabur top-down untuk bounty **Make the best turkey escape game**
(`turkey-run-game-01`) di [make.fun](https://make.fun/c/turkey-run-game-01),
dibuat oleh [@wantorieta15](https://make.fun/u/wantorieta15).

## Ceritanya

Besok adalah Thanksgiving — dan kamu adalah santapannya. Malam ini, seekor
kalkun kabur dari peternakan lewat labirin ladang jagung yang gelap, dikejar
petani dan anjingnya, menghindari oven yang membara dan pisau ukir yang
berpatroli, sampai ke gerbang hutan. Tiga level: **Farmyard → Corn Maze →
Kitchen**. Lolos dari dapur berarti bebas.

## Cara main

Buka `game/index.html` di desktop Chrome (atau `node serve.ts` lalu buka
http://localhost:8080). Tanpa build, tanpa network — semua file statis di
bawah `game/`.

| Kontrol | Aksi |
| --- | --- |
| WASD / panah | Berlari ke 4 arah |
| ENTER / klik | Mulai / main lagi |
| R | Restart |
| P | Pause |
| M | Suara on/off |

- **Makan jagung** (+50 skor), makin jauh berlari makin besar skor.
- **Sembunyi di jagung tinggi** — petani kehilangan jejakmu di sana
  (tulisan HIDDEN muncul di atas kalkun).
- **Hati-hati:** oven membakar, pisau ukir memotong, petani dan anjing
  menangkap. 3 nyawa; tertangkap 3 kali berarti tamat.
- **Jarak ke gerbang** terlihat di bar "TO FREEDOM" pada HUD; makin dekat,
  makin hijau barnya.
- **SPOTTED!** berkedip saat petani sudah melihatmu — lari!

## Yang ada di dalam game

- Labirin yang dibuat prosedural (seeded, beda tiap level dan tiap run),
  dengan jalan pintas ekstra supaya kejar-kejaran tetap adil.
- Musuh dengan AI sendiri: petani mencari jalan (BFS) dan memburu posisi
  terakhir yang ia lihat; anjing lebih cepat tapi berhenti mengendus
  tiap beberapa detik dan berlari di tengah koridor, bukan menempel
  dinding; pisau ukir berpatroli di koridor lurus.
- Malam hari dengan cahaya obor: kalkun membawa lingkaran cahaya hangat
  selebar 230 px dengan halo lembut supaya tetap jadi titik fokus,
  lentera petani dan mulut oven menyala menembus gelap; dinding jagung
  punya tiga varian (tegak berbuah, rimbun muda, kering berdaun jatuh)
  supaya labirin tidak terasa seperti wallpaper yang diulang.
- Semua sprite digambar di canvas dengan kode (tanpa aset unduhan):
  kalkun dengan kipas bulu dan kaki yang melangkah, petani bertopi jerami,
  anjing dengan ekor bergoyang, oven bata, jagung, dan gerbang hutan.
- Suara synth WebAudio (tanpa file suara): bunyi makan jagung, alarm
  ketahuan, dentuman tertangkap, dan fanfare saat lolos.
- Layar judul, HUD lengkap (nyawa, skor, jagung, level, jarak, waktu),
  layar tertangkap dan layar lolos — keduanya dengan tombol main lagi.

## Struktur kode

```
game/
  index.html        halaman + gaya
  src/
    config.js       semua angka (kecepatan, level, skor)
    random.js       RNG seeded (mulberry32)
    maze.js         labirin + pathfinding BFS
    world.js        aturan main: kalkun, petani, anjing, jebakan, skor
    render.js       semua gambar canvas, cahaya, HUD, layar
    input.js        keyboard + mouse
    audio.js        efek suara WebAudio
    shots.js        adegan screenshot deterministik (autopilot)
    main.js         loop + mesin state layar
main.ts             program hand-in: salin game/ + screenshots/ ke /output
serve.ts            server statis lokal (Node, stdlib saja)
shots.json          4 adegan screenshot
screenshots/       4 render asli dari kode game ini
```

## Screenshot

1. `1-title.jpg` — layar judul di atas labirin malam.
2. `2-chase.jpg` — kejar-kejaran di tengah labirin, HUD lengkap.
3. `3-escape.jpg` — lolos dari dapur, layar ESCAPED.
4. `4-caught.jpg` — tertangkap petani, layar CAUGHT + restart.

## Lisensi

MIT — lihat [LICENSE](LICENSE).
