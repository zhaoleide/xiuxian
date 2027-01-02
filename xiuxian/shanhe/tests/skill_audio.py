"""Render all 24 skill audio cues, multi-stage sounds, stereo pan, and mute in Chromium."""
from surface import surface, blank

with surface() as (browser, url):
    page = browser.new_page()
    blank(page, url)
    result = page.evaluate("""async () => {
      const cues = [
        'swing1','swing2','swing3','dodge','evade','heal','breakthrough',
        's0','s1','s2','s3','s4','s5','s6','s6_return','s7','s8',
        's9_charge','s9_release','s9_pulse','s10','s11_charge','s11_release',
        't0','t1_charge','t1_release','t1_pulse','t2','t3','t4','t5','t6',
        't7_charge','t7_release','t8','t9_charge','t9_release','t9_pulse',
        't10_charge','t10_release','t11_charge','t11_release',
        'orbPickup','lootRare','lootMythic','multikill',
        'pan_left','pan_right','muted'
      ]
      const rate = 48000, step = rate * 1.5
      const audio = new OfflineAudioContext(2, step * cues.length, rate)
      let now = 0
      Object.defineProperties(audio, {
        currentTime: {configurable: true, get: () => now},
        state: {configurable: true, get: () => 'running'}
      })
      window.AudioContext = class { constructor() { return audio } }
      const {sound, unlock, toggleMute} = await import('../src/audio.mjs')
      const {rng} = await import('./world.mjs')
      Math.random = rng(409)
      unlock()
      cues.forEach((cue, i) => {
        now = i * 1.5
        if (cue === 'muted') {
          toggleMute()
          sound('t11_release', 0)
        } else if (cue === 'pan_left') {
          sound('s0', -0.7)
        } else if (cue === 'pan_right') {
          sound('s0', 0.7)
        } else {
          sound(cue, 0)
        }
      })
      delete audio.state
      delete audio.currentTime
      const buf = await audio.startRendering()
      const left = buf.getChannelData(0), right = buf.getChannelData(1)
      return Object.fromEntries(cues.map((cue, i) => {
        const start = i * step, end = start + step
        let peak = 0, power = 0, lPow = 0, rPow = 0
        for (let j = start; j < end; j++) {
          const l = left[j], r = right[j]
          peak = Math.max(peak, Math.abs(l), Math.abs(r))
          lPow += l * l
          rPow += r * r
          power += (l * l + r * r) * 0.5
        }
        return [cue, {peak, power, lPow, rPow}]
      }))
    }""")
    muted = result.pop('muted')
    pan_l = result.pop('pan_left')
    pan_r = result.pop('pan_right')
    print(f"muted={muted}")
    print(f"pan_left L={pan_l['lPow']:.2f} R={pan_l['rPow']:.2f}")
    print(f"pan_right L={pan_r['lPow']:.2f} R={pan_r['rPow']:.2f}")
    bad = {k: v for k, v in result.items() if not (.05 < v['peak'] < .99 and v['power'] > 1)}
    if bad:
        print("OUT_OF_RANGE:", bad)
    distinct = len({round(v['power'], 1) for v in result.values()})
    print(f"cues={len(result)} distinct_power={distinct} max_peak={max(v['peak'] for v in result.values()):.4f} min_power={min(v['power'] for v in result.values()):.2f}")
    assert muted == {'peak': 0, 'power': 0, 'lPow': 0, 'rPow': 0}, muted
    assert not bad, bad
    assert distinct >= 32, f"Expected >= 32 distinct cue energies, got {distinct}"
    assert pan_l['lPow'] > pan_l['rPow'] * 1.4, pan_l
    assert pan_r['rPow'] > pan_r['lPow'] * 1.4, pan_r
    print("SKILL_AUDIO_OK")
