'use strict';
/* 七档专属揭晓乐句：实时合成，档位越高声部越多、旋律越舒展。
   playRevealScore(tier, playTone, seconds) 会把整段乐句压缩进该档演出时长。 */
window.AV = window.AV || {};
const revealScores = [
  {name:'尘光',       bpm:120, melody:[76,79,84],                                    chords:[[60,67,76]],                                                                    style:'sine'},
  {name:'蓝潮',       bpm:118, melody:[74,77,81,86],                                 chords:[[62,69,77],[57,64,74]],                                                      style:'triangle'},
  {name:'极光之帆',   bpm:110, melody:[69,72,76,81,84,88,91],                        chords:[[57,64,72,76],[53,60,69,76],[55,62,71,79]],                                    style:'sine'},
  {name:'猎户座来信', bpm:94,  melody:[72,76,79,83,84,83,79,88],                     chords:[[48,55,59,64],[50,57,60,65],[45,52,57,64]],                                    style:'triangle'},
  {name:'日冕序曲',   bpm:112, melody:[67,72,76,79,84,88,91,88,84,96],               chords:[[48,55,64,67],[53,60,67,69],[55,62,65,71],[48,55,64,72]],                     style:'triangle'},
  {name:'引力赞歌',   bpm:86,  melody:[64,67,71,76,79,83,86,84,83,91,88,95],         chords:[[40,47,55,59],[48,55,62,67],[45,52,60,64],[47,54,63,66],[40,47,59,67]],         style:'sine'},
  {name:'星河重生',   bpm:90,  melody:[69,76,81,84,88,91,93,96,95,93,91,88,100,96,93,105], chords:[[45,52,60,64],[41,48,57,64],[48,55,64,67],[43,50,59,62],[45,52,64,72],[40,47,55,67]], style:'triangle'}
];
function playRevealScore(tier, playTone, seconds) {
  const score = revealScores[tier];
  if (!score) return;
  const natural = 60 / score.bpm;
  const spacing = tier < 3 ? .24 : .36;
  const measure = tier >= 4 ? 1.45 : 1.7;
  const melodicEnd = (score.melody.length - 1) * spacing + 1.1;
  const harmonicEnd = (score.chords.length - 1) * measure + 2.3;
  const beat = Math.min(natural, Math.max(.08, (seconds * .95) / Math.max(melodicEnd, harmonicEnd)));
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  const T = (n, delay, dur, gain, type, end, swell) =>
    playTone(hz(n), hz(end ?? n), delay, Math.max(.08, dur * beat), gain, type ?? 'sine', !!swell);

  score.melody.forEach((n, i) => {
    const at = i * spacing * beat;
    T(n, at, .66, .105, score.style);
    if (tier >= 2) T(n + 12, at + beat * .34, .5, .028, 'sine');
    if (tier >= 4) T(n - 12, at + .012, .7, .038, 'triangle');
    if (tier >= 5) T(n + 7, at + beat * .5, .55, .018, 'sine');
  });
  score.chords.forEach((chord, i) => {
    const at = i * measure * beat;
    chord.forEach((n, voice) => T(n, at + voice * .018, 2.1, tier >= 3 ? .068 : .038, 'sine', n, tier >= 3));
    if (tier >= 4) T(chord[0] - 12, at, 1.45, .09, 'triangle', chord[0] - 12);
    if (tier >= 5) chord.forEach((n, voice) => T(n + 12, at + .22 + voice * .02, 1.3, .022, 'sine'));
  });
  if (tier >= 6) {
    for (let i = 0; i < 8; i++) T(score.melody[i % score.melody.length] + 12, (i * .3 + 1.2) * beat, .8, .03, 'sine');
  }
}
AV.revealScores = revealScores;
