'use strict';
/* 十档专属主题曲：实时合成、至少 30 秒，越稀有越长、声部越多。
   playRevealScore(tier, playTone, seconds) 把完整乐句铺满该档时长。 */
window.AV = window.AV || {};
const revealScores = [
  {name:'尘光',       bpm:120, melody:[76,79,84,79],                                          chords:[[60,67,76],[57,64,72]],                                                                    style:'sine'},
  {name:'蓝潮',       bpm:118, melody:[74,77,81,86,81,77],                                    chords:[[62,69,77],[57,64,74]],                                                                    style:'triangle'},
  {name:'极光之帆',   bpm:110, melody:[69,72,76,81,84,88,91],                                  chords:[[57,64,72,76],[53,60,69,76],[55,62,71,79]],                                            style:'sine'},
  {name:'猎户座来信', bpm:94,  melody:[72,76,79,83,84,83,79,88],                               chords:[[48,55,59,64],[50,57,60,65],[45,52,57,64]],                                            style:'triangle'},
  {name:'日冕序曲',   bpm:112, melody:[67,72,76,79,84,88,91,88,84,96],                         chords:[[48,55,64,67],[53,60,67,69],[55,62,65,71],[48,55,64,72]],                             style:'triangle'},
  {name:'引力赞歌',   bpm:86,  melody:[64,67,71,76,79,83,86,84,83,91,88,95],                   chords:[[40,47,55,59],[48,55,62,67],[45,52,60,64],[47,54,63,66],[40,47,59,67]],             style:'sine'},
  {name:'星河重生',   bpm:90,  melody:[69,76,81,84,88,91,93,96,95,93,91,88,100,96,93,105],     chords:[[45,52,60,64],[41,48,57,64],[48,55,64,67],[43,50,59,62],[45,52,64,72],[40,47,55,67]], style:'triangle'},
  {name:'永夜低语',   bpm:78,  melody:[57,64,69,72,76,79,76,72,84,81,79,88,86,84,91,96],      chords:[[33,40,48,57],[36,43,52,60],[31,38,48,55],[38,45,55,62],[33,43,52,60]],                style:'sine'},
  {name:'寂灭回响',   bpm:70,  melody:[52,59,64,67,71,74,71,67,79,76,74,83,81,79,86,91,88],   chords:[[28,35,43,52],[31,38,47,55],[26,33,43,50],[33,40,50,57],[28,38,47,55]],                style:'triangle'},
  {name:'终焉交响',   bpm:64,  melody:[48,55,60,64,67,72,67,64,76,72,79,84,81,79,88,91,96,93], chords:[[24,31,39,48],[27,34,43,51],[22,29,39,46],[29,36,46,53],[24,34,43,51],[31,39,48,55]], style:'sine'}
];
/* 主题曲时长：0–4 档为实时合成乐句；5–9 档为授权原曲裁切的高潮段，
   长度与 media/epic-*.mp3 一一对应，至少 30 秒且越稀有越长。 */
const scoreSeconds = [30, 34, 40, 48, 58, 30, 40, 50, 62, 76];
function playRevealScore(tier, playTone, seconds) {
  const score = revealScores[tier];
  if (!score) return;
  /* seconds > 0 时按传入时长演奏（自动观测的快速/极速模式会缩短），否则用该档完整时长（≥30 秒）。 */
  const total = seconds > 0 ? seconds : (scoreSeconds[tier] || 30);
  const natural = 60 / score.bpm;
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  const T = (n, delay, dur, gain, type, end, swell) => {
    if (delay >= total - .3) return;
    playTone(hz(n), hz(end ?? n), delay, Math.min(dur, total - delay), gain, type ?? 'sine', !!swell);
  };
  /* 反复发展主题动机：每一遍提高密度与音区，形成「越听越大」的推进。 */
  let cursor = 0, pass = 0;
  while (cursor < total - .5 && pass < 60) {
    const lift = Math.min(pass, 8), speed = 1 + pass * .025;
    score.melody.forEach((n, i) => {
      const at = cursor + i * natural * .82 / speed;
      const accent = pass === 0 ? 1 : (i % 4 === 0 ? 1.14 : .84);
      T(n + lift, at, natural * .72, .078 * accent, score.style);
      if (tier >= 2) T(n + 12 + lift, at + natural * .2, natural * .5, .024, 'sine');
      if (tier >= 4) T(n - 12, at + .012, natural * .8, .03, 'triangle');
      if (tier >= 5) T(n + 7, at + natural * .3, natural * .55, .015, 'sine');
      if (tier >= 7 && i % 3 === 0) T(n + 19, at + natural * .1, natural * .4, .012, 'sine');
    });
    score.chords.forEach((chord, i) => {
      const at = cursor + i * natural * 3.4 / speed;
      chord.forEach((n, voice) => T(n + Math.min(lift, 4), at + voice * .022, natural * 3.1,
        tier >= 3 ? .052 : .028, 'sine', n + Math.min(lift, 4), tier >= 3));
      if (tier >= 4) T(chord[0] - 12, at, natural * 2.4, .062, 'triangle');
      if (tier >= 6) chord.forEach((n, voice) => T(n + 12, at + natural * .4 + voice * .02, natural * 1.8, .017, 'sine'));
    });
    if (tier >= 5) T(score.melody[0] - 24, cursor, natural * 4, .09, 'triangle', score.melody[0] - 24, true);
    cursor += score.melody.length * natural * .82 / speed + natural * 1.6;
    pass++;
  }
  /* 终止式：低音与和弦同时落地 */
  const cadence = score.chords[score.chords.length - 1];
  const at = Math.max(0, total - 2.4);
  cadence.forEach((n, v) => T(n, at + v * .05, 2.1, .1, 'sine', n, true));
  if (tier >= 5) T(cadence[0] - 24, at, 2.2, .12, 'triangle', cadence[0] - 24, true);
  if (tier >= 8) [0, 7, 12, 19].forEach((n, i) => T(cadence[0] + n, at + .4 + i * .18, 1.6, .05, 'sine'));
}
AV.revealScores = revealScores;
AV.scoreSeconds = scoreSeconds;
