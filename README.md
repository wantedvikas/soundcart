<p align="center"><img src="docs/logo.svg" alt="Soundcart logo" width="120"></p>

<h1 align="center">Soundcart</h1>

<p align="center">
  <b>A 3D driving game you can hear.</b><br>
  The whole game is 5.6 KB. One phone plays it as 17 seconds of sound, another phone listens, and the game opens.
</p>

<p align="center">
  <a href="https://wantedvikas.github.io/soundcart/"><img alt="Live demo" src="https://img.shields.io/badge/demo-live-c89a00?style=for-the-badge"></a>
  <img alt="Game: 5.6 KB" src="https://img.shields.io/badge/game-5.6%20KB-122c31?style=for-the-badge">
  <a href="LICENSE"><img alt="Code: MIT" src="https://img.shields.io/badge/code-MIT-122c31?style=for-the-badge"></a>
</p>
<p align="center">
  <img alt="Rules in Blood" src="https://img.shields.io/badge/rules-Blood-a11d1d">
  <img alt="3D world in GLSL" src="https://img.shields.io/badge/3D%20world-GLSL-5586a4">
  <img alt="No dependencies" src="https://img.shields.io/badge/dependencies-none-5e5c58">
  <a href="https://x.com/vikasfrontend"><img alt="Follow @vikasfrontend on X" src="https://img.shields.io/badge/follow-%40vikasfrontend-000000?logo=x&logoColor=white"></a>
</p>

<p align="center"><img src="docs/game.gif" alt="A green supercar drives down a wet seaside street in the rain, past buildings, palms and traffic, with lightning in the sky" width="300"></p>

## Try it

1. Open **[wantedvikas.github.io/soundcart](https://wantedvikas.github.io/soundcart/)** on two devices.
2. On one, tap **Listen for the game** and allow the microphone.
3. On the other, turn the volume up and tap **Play the sound**. Hold the two close.

Only one device? The page has a button that opens the game directly.

The listening device never downloads the game file. Watch the network tab: the page fetches the sound decoder and its icon, nothing else. Once the page is open it needs no network.

Hold the left or right half of the screen to steer, or use the arrow keys.

## What is in the 5.6 KB

| Part | Written in | Where |
|---|---|---|
| Driving, traffic, crashes, score | [Blood](https://github.com/anomalyco/blood) | [`game/racer.blood`](game/racer.blood) |
| Street, cars, rain, reflections, lightning, score digits | GLSL | [`game/street.glsl`](game/street.glsl) |

There are no images and no 3D models. The street is a set of formulas (signed distance functions) that the graphics chip works out again for every pixel of every frame. Blood carries the shader as text inside the same WebAssembly file, so a single file is the whole game.

The page around it is plain JavaScript: it unpacks the file, passes your steering to Blood and hands the shader to WebGL 2. If a device is too slow, it draws fewer pixels.

## How it travels

1. The WebAssembly file is compressed to 5,628 bytes and cut into 119-byte pieces.
2. Extra pieces (25%) are mixed from the real ones, so lost pieces can be rebuilt.
3. Each piece gets error correction and a checksum.
4. The bits set the phase of **512 tones played together**, from 1 to 7 kHz (OFDM).
5. The listener finds the rising chirp that starts every burst, measures the room, reads the tones and collects pieces until the game is complete.

It is all in [`clean.js`](clean.js), with no libraries.

## What works and what does not

`npm test` compresses the sound the way phones and video apps do, plays it through a simulated room, and checks that every byte comes back.

| Compression | Direct | Normal room | Echoey, noisy room |
|---|---|---|---|
| No compression | 12.2 s | 12.2 s | 12.9 s |
| AAC 128k | 12.2 s | 12.2 s | no |
| AAC 64k | 12.2 s | 18.9 s | no |
| AAC 48k | 12.2 s | 12.9 s | no |
| AAC 32k mono | no | no | no |
| HE-AAC 48k | 12.3 s | 12.3 s | no |
| AAC 128k then 64k | 12.2 s | no | no |

These are simulations. A real phone, speaker and room can do better or worse.

- Keep the devices close and the volume high. Echo and background noise are the main enemies.
- Turn Bluetooth speakers and headphones off.
- The microphone needs a secure (https) page or localhost.
- WebGL 2 is required.

## Run it

```sh
npx serve .          # then open the address it prints
npm test             # needs Node 22 and ffmpeg
```

To rebuild the game you need Blood 0.0.27 and `wasm-ld`:

```sh
BLOOD=/path/to/blood BLOOD_WASM_LD=/path/to/wasm-ld npm run build
```

The build shrinks the shader ([`pack.mjs`](game/pack.mjs)), puts it into the Blood source, runs the Blood test and compiles. Then [`trim.mjs`](game/trim.mjs) empties the functions the game never calls, such as Blood's memory manager. It keeps a cut only if 40,000 steps of play end exactly the same. That saves about 1.3 KB, or 3 seconds of sound.

Blood is a new, pre-alpha language, so a later version may need changes here.

## Not a new idea

Home computers loaded games from cassette tapes in the 1980s, and [ggwave](https://github.com/ggerganov/ggwave) sends short messages between devices as sound. Soundcart puts the pieces together: a 3D game small enough for one short clip, and a page that catches and runs it.

## Licence

[MIT](LICENSE). Made by [Vikas Ghodke](https://www.vikasghodke.com) with Claude.
