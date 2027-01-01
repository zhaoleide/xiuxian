"""V2 compatibility, recovery of corrupt text and storage-denied guest play."""
from surface import surface,blank
import json
with surface() as (browser,url):
    errors=[]
    def new():
        page=browser.new_page(viewport={'width':1280,'height':720},accept_downloads=True)
        page.set_default_timeout(80000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        return page
    p=new()
    p.add_init_script("""Object.defineProperty(window,'localStorage',{get(){
      throw new DOMException('Storage unavailable','SecurityError')
    }})""")
    p.goto(url)
    p.wait_for_selector('#blocked:visible')
    guest=p.locator('#blocked [data-action=guest]')
    assert guest.is_visible(), 'No file-only mode when device storage is disabled'
    guest.click()
    p.wait_for_selector('#dock')
    assert '临时' in p.locator('#saveAlert').inner_text()
    p.locator('#tools [data-action=records]').click()
    with p.expect_download() as download:
        p.locator('[data-action=download]').click()
    assert json.loads(download.value.path().read_text())['version']==3
    p.close()
    print('Denied storage keeps file export',flush=True)
    p=new()
    blank(p,url)
    p.evaluate("localStorage.setItem('tingleidu.v3','broken')")
    p.goto(url)
    p.wait_for_selector('#blocked:visible')
    assert '保留' in p.locator('#reason').inner_text()
    p.locator('[data-action=backup]').click()
    p.wait_for_selector('#dock')
    assert p.evaluate("localStorage.getItem('tingleidu.v3.corrupt')")== 'broken'
    assert p.evaluate("JSON.parse(localStorage.getItem('tingleidu.v3')).version===3")
    p.close()
    print('Damaged save preserved',flush=True)
    p=new()
    blank(p,url)
    original=p.evaluate("""async()=>{
      const {encode}=await import('../src/save.mjs')
      const {newProfile}=await import('./profile.mjs')
      const old=newProfile()
      old.chapter={accepted:true,qi:true,thunder:true,wind:true,rescued:true,returned:false}
      old.round=2;old.cleared=true
      old.pendingSword={id:'sword-2',pierce:true,echo:false,tier:3,affix:1,roll:2}
      old.cultivation={rank:3,art:2,essence:88,floors:4}
      const data=encode({...old,hero:{hp:68}})
      localStorage.setItem('tingleidu.v2',data)
      return data
    }""")
    p.goto(url)
    p.wait_for_selector('#dock')
    assert p.locator('#level').inner_text()=='22'
    p.locator('#objective').click()
    p.wait_for_selector('#route[hidden]',state='attached')
    p.keyboard.press('f')
    p.locator('#panel [data-do=claim]').click()
    p.reload()
    p.wait_for_selector('#dock')
    record=p.evaluate("JSON.parse(localStorage.getItem('tingleidu.v3'))")
    assert not record['pendingSword'] and [item['id'] for item in record['inventory']]==['sword-2']
    assert p.evaluate("localStorage.getItem('tingleidu.v2')")==original
    assert not errors,errors
    print('Old progress loaded, sword claimed once, V2 unchanged')
