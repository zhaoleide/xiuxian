"""Input and map regressions in the source client, with real browser focus and saves."""
import unittest
from surface import surface


class Client(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.browser,cls.url=cls.enterClassContext(surface())

    def setUp(self):
        page=self.page=self.browser.new_page(viewport={'width':1280,'height':720})
        self.addCleanup(page.close)
        self.errors=[]
        page.on('pageerror',lambda e:self.errors.append(str(e)))
        page.set_default_timeout(90000)
        page.add_init_script('window.__SHANHE_DEV__=true')
        page.goto(self.url+'?check')
        page.wait_for_selector('#dock')
        page.evaluate('()=>{window.g=shanhe.client.game}')
        self.press=page.keyboard.press

    def tearDown(self):
        self.assertFalse(self.errors)

    def test_dense_enemy_sprites_and_health_bars_leave_the_hero_visible(self):
        # Compare the same idle pose looking east and west, with and without
        # enemies. Only the hero changes between the two frames of each pair.
        visible,side_bar,overlap,contrast=self.page.evaluate("""async()=>{
          const {makeEnemy}=await import('./bestiary.mjs')
          const {render}=shanhe.client,h=g.hero
          g.paused=true
          g.time=1
          g.noNumbers=true
          g.effects=[]
          g.enemies=[]
          h.hp=h.maxHp-1
          g.lastFight=g.time
          const ctx=document.getElementById('scene').getContext('2d')
          const {x,y}=render.screen(h),u=render.cam.u
          function pixels(dir){
            h.dir=dir
            render.draw(g)
            const frame=ctx.getImageData(x-u*.55,y-u*2.55,u*1.1,u*2.6)
            return new Uint32Array(frame.data.buffer)
          }
          const changed=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0)
          const alone=changed(pixels(0),pixels(Math.PI))
          for(let i=0;i<32;i++){
            const e=makeEnemy('bandit',i,{x:h.x+(i%7-3)*.68,y:h.y+.45+Math.floor(i/7)*.6})
            e.dir=-Math.PI/2
            g.enemies.push(e)
          }
          const left=pixels(0),right=pixels(Math.PI)
          // Sample an unobscured enemy bar beside the hero as the color reference.
          const bar=ctx.getImageData(x-3*.68*u,y+(.45*.62-1.97)*u+2,1,1).data
          const red=new Uint32Array(bar.buffer)[0]
          // Put the brightest part of a lightning column directly on the
          // player. Count colour contrast as well as the number of pixels.
          const energy=(a,b)=>a.reduce((n,v,i)=>n+
            Math.abs((v&255)-(b[i]&255))+Math.abs((v>>8&255)-(b[i]>>8&255))+
            Math.abs((v>>16&255)-(b[i]>>16&255)),0)
          g.effects=[{kind:'bolt',school:'thunder',id:'t11',order:0,
            x:h.x,y:h.y,start:g.time-.1,duration:.58,radius:1.8}]
          const contrast=energy(pixels(0),pixels(Math.PI))/energy(left,right)
          return [changed(left,right)/alone,bar[0]>2*bar[1],right.filter(v=>v===red).length,contrast]
        }""")
        with self.subTest('silhouette'):
            self.assertGreater(visible,.85)
            self.assertGreater(contrast,.7)
        with self.subTest('health bars'):
            self.assertTrue(side_bar)
            self.assertEqual(overlap,0)

    def test_held_attack_aims_at_hovered_enemy_through_third_swing(self):
        page=self.page
        # The optional village post stays put and has no tutorial aim override.
        x,y=page.evaluate("""async()=>{
          const {interact}=await import('./game.mjs')
          const post=g.map.pois.find(q=>q.id==='practice')
          Object.assign(g.hero,{x:post.x-1.7,y:post.y})
          g.p.chapter.thunder=true
          g.p.equipment.tassel='thunder'
          interact(g,'practice')
          const {render}=shanhe.client
          render.draw(g)
          const p=render.screen(post)
          return [p.x,p.y-render.cam.u*.72]
        }""")
        page.mouse.move(x,y)
        self.assertTrue(page.evaluate('!g.lesson&&!!g.practice&&g.hover===g.practice'))
        page.keyboard.down('j')
        page.wait_for_function('g.hero.step===3&&g.time-g.hero.actionStart>.2',timeout=10000)
        page.keyboard.up('j')
        self.assertEqual(page.evaluate('g.hero.marks.length'),1)

    def assert_safe_focus(self):
        target=self.page.evaluate("""()=>{
          const a=document.activeElement
          return a.closest('#panel')&&!a.closest('button')?'safe':a.outerHTML.slice(0,100)
        }""")
        self.assertEqual(target,'safe')

    def test_paused_book_cannot_activate_hud(self):
        page=self.page
        auto=page.locator('#auto')
        auto.click()
        auto.click()
        self.assertTrue(page.evaluate("document.activeElement.id==='auto'&&!g.auto.active"))
        self.press('b')
        self.press('Space')
        self.assertTrue(page.evaluate('g.paused&&!g.auto.active'))
        self.press('Enter')
        self.assertTrue(page.evaluate('g.paused&&!g.auto.active'))
        self.assert_safe_focus()
        auto.focus()
        self.assert_safe_focus()
        self.press('Tab')
        self.assertTrue(page.evaluate("document.activeElement.matches('#panel button')"))
        self.press('Shift+Tab')
        self.assertTrue(page.evaluate("!!document.activeElement.closest('#panel')"))
        self.press('Tab')
        self.assertTrue(page.evaluate("!!document.activeElement.closest('#panel')"))
        page.locator('[data-spell=s2]').drag_to(page.locator('[data-slot="0"]'))
        self.assertTrue(page.evaluate("g.p.builds.sword.slots[0]==='s2'"))
        page.locator('[data-school=thunder]').press('Space')
        self.assertTrue(page.evaluate("g.p.school==='thunder'"))
        page.locator('#panel header button').press('Enter')
        self.assertTrue(page.evaluate("!g.paused&&document.activeElement.id==='scene'"))
        auto.click()
        self.assertTrue(page.evaluate('g.auto.active'))

    def test_confirmation_ignores_background_clicks_and_held_space(self):
        page=self.page
        page.keyboard.down('Space')
        page.locator('#tools [data-action=records]').click()
        page.locator('[data-write="1"]').click()
        page.locator('[data-overwrite="1"]').click()
        self.assert_safe_focus()
        page.keyboard.down('Space')  # key repeat after switching dialogs
        page.keyboard.up('Space')
        self.press('Enter')
        self.assertTrue(page.locator('[data-action=writeConfirmed]').is_visible())
        page.evaluate('g.hero.hp=10')
        page.locator('[data-use=drink]').dispatch_event('click')
        self.assertEqual(page.evaluate('[g.p.potions,g.hero.hp]'),[2,10])
        page.locator('#auto').dispatch_event('click')
        self.assertTrue(page.evaluate('g.paused&&!g.auto.active'))
        self.assert_safe_focus()
        page.locator('[data-action=writeConfirmed]').press('Enter')
        self.assertEqual(page.evaluate('shanhe.client.journal.read(1).hp'),10)

    def test_first_clear_survives_retry_and_reload(self):
        page=self.page
        event=page.locator('.waypoints [data-go=event-he]')
        page.evaluate("g.p.relics.push('cold')")  # Another region's first clear.
        self.press('m')
        self.assertNotIn('已完成',event.inner_text())
        self.press('Escape')
        page.evaluate("""async()=>{
          const {interact,step}=await import('./game.mjs')
          const anchor=g.map.pois.find(p=>p.id==='event-he')
          Object.assign(g.hero,{x:anchor.x,y:anchor.y})
          interact(g,anchor.id,'begin')
          for(let wave=0;wave<2;wave++){
            for(const e of g.enemies.filter(e=>e.event))g.hit(e,1e6,'basic')
            step(g,1/30)
          }
          const {x,y}=g.event.point
          Object.assign(g.hero,{x,y})
          interact(g,'objective')
          shanhe.client.update()
        }""")
        self.assertTrue(page.evaluate("g.p.relics.includes('grain')"))
        self.press('m')
        countdown=event.inner_text()
        self.assertIn('后刷新',countdown)
        self.press('Escape')
        page.evaluate("""async()=>{
          const {advanceTimers}=await import('./encounters.mjs')
          advanceTimers(g,600)
          g.save()
          shanhe.client.update()
        }""")
        page.reload()
        page.wait_for_selector('#dock')
        self.press('m')
        page.locator('[data-filter=places]').click()
        after=event.inner_text()
        self.assertIn('已完成',page.locator('.pin[data-go=event-he]').get_attribute('title'))
        self.assertNotIn('后刷新',after)
        self.assertIn('已完成',after)
        self.assertIn('已完成',countdown)
        event.click()
        self.assertTrue(page.evaluate('!!shanhe.client.game.walk'))


if __name__=='__main__':
    unittest.main()
