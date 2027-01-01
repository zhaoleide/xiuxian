"""Source regressions for tab ownership, controls and dense combat."""
import unittest
from surface import blank,surface


class Boot(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.browser,cls.url=cls.enterClassContext(surface())

    def setUp(self):
        ctx=self.browser.new_context()
        ctx.set_default_timeout(90000)
        self.addCleanup(ctx.close)
        self.page=ctx.new_page()
        self.other=ctx.new_page()
        blank(self.other,self.url)

    def assert_free(self):
        lease,locks=self.other.evaluate("""async()=>[
          localStorage.getItem('tingleidu.v3.lease'),(await navigator.locks.query()).held
        ]""")
        self.assertIsNone(lease)
        self.assertEqual(locks,[])

    def test_leave_during_loading(self):
        self.page.add_init_script('Image.prototype.decode=()=>new Promise(()=>{})')
        self.page.goto(self.url,wait_until='domcontentloaded')
        self.page.wait_for_function("!!localStorage.getItem('tingleidu.v3.lease')")
        self.page.wait_for_load_state('networkidle')
        self.page.close()
        self.assert_free()

    def test_failed_asset(self):
        self.page.route('**/assets/ground.png',lambda route:route.abort())
        self.page.goto(self.url)
        self.page.wait_for_selector('#blocked:visible')
        self.assertIn('无法进入',self.page.locator('#reason').inner_text())
        self.assert_free()

    def damaged(self):
        self.other.evaluate("localStorage.setItem('tingleidu.v3','broken')")
        self.page.goto(self.url)
        self.page.wait_for_selector('#blocked:visible')

    def test_retry_damaged(self):
        self.damaged()
        with self.page.expect_navigation():
            self.page.click('[data-action=retry]')
        self.page.wait_for_selector('#blocked:visible')
        self.assertTrue(self.page.locator('[data-action=backup]').is_visible())
        self.assert_free()

    def test_recovery_cannot_replace_progress_made_in_the_meantime(self):
        self.damaged()
        result=self.other.evaluate("""async()=>{
          const {journal}=await import('./session.mjs')
          const {newProfile}=await import('./profile.mjs')
          const next=journal(localStorage,'second',navigator.locks)
          if(!await next.start())return false
          next.save({...newProfile(),materials:891})
          await next.release()
          return localStorage.getItem('tingleidu.v3')
        }""")
        self.assertTrue(result)
        self.page.click('[data-action=backup]')
        self.page.wait_for_selector('#blocked:visible, #dock:visible',timeout=80000)
        self.assertEqual(self.other.evaluate("localStorage.getItem('tingleidu.v3')"),result)


class Controls(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        browser,url=cls.enterClassContext(surface())
        cls.page=p=browser.new_page(viewport={'width':1280,'height':720})
        cls.errors=[]
        p.on('pageerror',lambda e:cls.errors.append(str(e)))
        p.add_init_script("window.__SHANHE_DEV__=true")
        p.goto(url+'?check')
        p.wait_for_selector('#dock',timeout=90000)
        p.set_default_timeout(15000)
        p.evaluate("""async()=>{
          window.c=shanhe.client
          const {newProfile}=await import('./profile.mjs')
          const {step,startSecret}=await import('./game.mjs')
          const {rng,location}=await import('./world.mjs')
          window.resetGame=()=>{
            delete document.hidden
            c.restore(newProfile())
            shanhe.ui.close(true)
            window.g=c.game
            g.rng=rng(810)
            c.update()
          }
          window.valley=()=>{
            const {x,y}=location(g.map,'gu')
            Object.assign(g.hero,{x,y})
            startSecret(g)
            c.update()
          }
          window.run=seconds=>{step(g,seconds);c.update();shanhe.clock.reset(performance.now())}
          window.clearRound=()=>{
            for(let i=0;i<400&&g.secret.completed!==10;i++)step(g,1)
            c.update()
          }
        }""")

    def setUp(self):
        self.page.evaluate('resetGame()')
        self.press=self.page.keyboard.press

    def tearDown(self):
        self.assertFalse(self.errors)

    def hunt(self):
        self.press('t')
        self.page.click('[data-action=seekCamp]')
        self.assertTrue(self.page.evaluate('!!g.walk?.hunt'))
        self.assertNotIn('已停挂',self.page.locator('#toast').inner_text())

    def test_hunt_background_and_return(self):
        p=self.page
        self.hunt()
        p.evaluate("""()=>{
          window.dispatchEvent(new Event('blur'))
          Object.defineProperty(document,'hidden',{value:true,configurable:true})
          document.dispatchEvent(new Event('visibilitychange'))
        }""")
        self.assertFalse(p.evaluate('g.paused'))
        # The actual browser timer must carry us through arrival into combat.
        p.wait_for_function('g.auto.active&&g.auto.kills>0',polling=300,timeout=35000)
        p.evaluate("""()=>{
          delete document.hidden
          document.dispatchEvent(new Event('visibilitychange'))
        }""")
        self.assertTrue(p.evaluate('!g.paused&&!g.walk&&g.auto.active'))
        self.press('t')
        p.evaluate("window.dispatchEvent(new Event('blur'))")
        self.assertTrue(p.evaluate('g.paused&&!g.auto.active'))

    def test_hunt_strategy_and_takeover(self):
        p=self.page
        self.hunt()
        p.click('#policy')
        self.assertIn('继续',p.locator('[data-action=goAuto]').inner_text())
        p.click('[data-action=goAuto]')
        self.assertTrue(p.evaluate('!g.paused&&g.walk?.hunt'))
        self.press('b')
        self.press('Escape')
        self.assertTrue(p.evaluate('g.paused&&!!g.walk?.hunt'))
        p.click('[data-action=manual]')
        self.assertTrue(p.evaluate('!g.paused&&!g.walk&&!g.auto.active'))

    def test_battle_refill_and_manual_space(self):
        p=self.page
        self.hunt()
        # Run the normal fixed-step simulation until the first cleared camp.
        count=p.evaluate("""async()=>{
          const {step}=await import('./game.mjs')
          for(let i=0;i<30*90;i++){
            step(g,1/30)
            if(g.hero.roll||g.hero.action==='Dodge')throw Error('自动闪避')
            if(g.auto.waitingFor&&g.p.timers[g.auto.waitingFor]>4&&
               !(g.hero.busyUntil>g.time||g.hero.rootUntil>g.time)){
              c.render.draw(g)
              c.update()
              shanhe.clock.reset(performance.now())
              return g.auto.kills
            }
          }
          return 0
        }""")
        self.assertGreater(count,0)
        self.assertIn('秒后补怪',p.locator('#autoReport').inner_text())
        self.assertTrue(p.evaluate('g.auto.active&&!g.hero.cooldowns.dodge'))
        p.mouse.move(755,379)
        self.press('Space')
        self.assertTrue(p.evaluate("!g.auto.active&&g.auto.reason==='手动接管'&&g.hero.cooldowns.dodge>0"))
        p.evaluate('run(12)')
        self.assertTrue(p.evaluate('g.enemies.some(e=>e.camp===g.auto.waitingFor)'))
        self.assertEqual(p.evaluate('g.auto.kills'),count)

    def test_end_round_during_rest(self):
        for panel in (False,True):
            with self.subTest(strategy=panel):
                result=self.page.evaluate("""panel=>{
                  resetGame()
                  valley()
                  document.querySelector('#auto').click()
                  clearRound()
                  const cleared=g.secret.completed===10&&g.auto.active&&g.secret.delay>g.time
                  if(panel)document.querySelector('#policy').click()
                  document.querySelector((panel?'#panel':'#autoReport')+' [data-action=stopRound]').click()
                  if(panel)document.querySelector('#panel [data-action=close]').click()
                  run(6)
                  return [cleared,g.secret.round,g.enemies.length,g.auto.active,g.secret.resting]
                }""",panel)
                self.assertEqual(result,[True,1,0,False,True])

    def test_automatic_start_retires_prompt(self):
        self.page.evaluate('valley()')
        toast=self.page.locator('#toast')
        self.assertIn('按 T 开启',toast.inner_text())
        self.press('t')
        self.assertNotIn('按 T 开启',toast.inner_text())

    def test_spring_action_and_cooldown(self):
        p=self.page
        p.evaluate('valley();g.hero.hp=10')
        self.press('f')
        panel=p.locator('#panel')
        rest=panel.locator('[data-do=rest]')
        self.assertIn('30',panel.inner_text())
        self.assertTrue(rest.is_enabled())
        rest.click()
        self.assertTrue(p.evaluate('g.hero.hp===g.hero.maxHp'))
        self.press('f')
        self.assertTrue(rest.is_disabled())
        self.press('Escape')
        p.evaluate("""async()=>{
          const {advanceTimers}=await import('./encounters.mjs')
          advanceTimers(g,10)
        }""")
        self.press('f')
        self.assertRegex(panel.inner_text(),r'(19|20)\s*秒')
        self.assertTrue(rest.is_disabled())
        self.press('Escape')
        p.evaluate("""async()=>{
          const {advanceTimers}=await import('./encounters.mjs')
          advanceTimers(g,20)
        }""")
        self.press('f')
        self.assertTrue(rest.is_enabled())

    def test_smith_confirmation_return(self):
        p=self.page
        p.evaluate("""()=>{
          Object.assign(g.p.chapter,{accepted:true,qi:true,returned:true})
          g.p.cleared=true
        }""")
        self.press('f')
        p.click('[data-action=again]')
        p.click('[data-action=talk]')
        self.assertEqual(p.locator('#panelTitle').inner_text(),'陆铁匠')
        self.assertTrue(p.locator('[data-action=again]').is_visible())
        self.assertEqual(p.evaluate('g.p.round'),1)

    def test_legacy_trial_record(self):
        self.page.evaluate("g.p.cultivation.floors=19")
        self.press('c')
        text=self.page.locator('#panel').inner_text()
        self.assertIn('19',text)
        self.assertNotRegex(text,r'19\s*/\s*18')

    def test_moved_resource_generators(self):
        p=self.page
        for school in ('sword','thunder'):
            with self.subTest(school=school):
                p.evaluate("""async school=>{
                  resetGame()
                  const {setSlot}=await import('./skills.mjs')
                  g.p.school=school
                  setSlot(g,4,school[0]+'0')
                  c.update()
                }""",school)
                self.press('k')
                self.assertIn('2',p.evaluate('g.messages.at(-1).text'))

    def test_no_generator_equipped(self):
        p=self.page
        p.evaluate("""()=>{
          g.p.level=30
          g.p.builds.sword.slots=['s1','s3','s5','s6','s7','s9']
          c.update()
        }""")
        self.press('k')
        self.assertIn('B',p.evaluate('g.messages.at(-1).text'))

    def test_pending_unlocks_follow_first_empty_slot(self):
        p=self.page
        p.evaluate("""async()=>{
          const {setSlot}=await import('./skills.mjs')
          setSlot(g,5,'s1')
          c.update()
        }""")
        empty=p.locator('#hotbar .empty')
        self.assertIn('3级',empty.first.inner_text())
        self.assertIn('5级',empty.last.inner_text())
        p.evaluate("""async()=>{
          const {gainXP}=await import('./profile.mjs')
          gainXP(g,310,15)
          c.update()
        }""")
        self.assertEqual(p.locator('#hotbar button').nth(2).get_attribute('data-use'),'s4')
        self.assertIn('5级',empty.first.inner_text())

    def test_empty_right_click(self):
        p=self.page
        p.evaluate("""async()=>{
          const {setSlot}=await import('./skills.mjs')
          setSlot(g,5,'s1')
          c.update()
        }""")
        p.mouse.click(640,420,button='right')
        self.assertTrue(p.evaluate("g.paused&&shanhe.ui.name==='book'"))

    def test_displaced_priority_bars_and_warnings(self):
        bars,warnings,hero=self.page.evaluate("""async()=>{
          const {labels}=await import('./labels.mjs')
          const {makeEnemy}=await import('./bestiary.mjs')
          const {camera,project}=await import('./scenery.mjs')
          Object.assign(g.hero,{x:250,y:260,hp:85})
          const cam=camera(g.map,g.hero,1280,720)
          const pt=project(cam,g.hero)
          g.enemies=['handler','handler','bandit'].map((kind,i)=>({
            ...makeEnemy(kind,i,g.hero),windup:{kind:'whistle'},shock:1
          }))
          const node=document.createElement('canvas')
          node.width=1280;node.height=720
          const ctx=node.getContext('2d')
          labels(ctx,cam,g,true)
          const rows=colors=>{
            const found=[]
            const {data}=ctx.getImageData(pt.x-36,0,72,pt.y)
            let last=-10
            for(let i=0;i<data.length;i+=4){
              const rgb=(data[i]<<16)+(data[i+1]<<8)+data[i+2]
              if(!colors.includes(rgb))continue
              const y=Math.floor(i/(4*72))
              if(y-last>5)found.push(y)
              last=y
            }
            return found
          }
          return [rows([0xe98649,0xdf5646]),rows([0xffd267]),rows([0x76e1a4])]
        }""")
        self.assertEqual(len(bars),3)
        self.assertEqual(len(warnings),3)
        self.assertEqual(len(hero),1)
        for bar,warning,below in zip(bars,warnings,bars[1:]+hero):
            self.assertGreater(warning,bar+9)
            self.assertLess(warning+15,below)


if __name__=='__main__':
    unittest.main()
