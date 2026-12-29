"""Run against the portable build using Python Playwright and a local Chromium."""
from pathlib import Path
from tempfile import TemporaryDirectory
from shutil import which
from base64 import b64encode
import json
import sys
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parent.parent
url = (Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'dist/Ringo.html')
with sync_playwright() as pw, TemporaryDirectory() as td:
    dest = Path(sys.argv[2] if len(sys.argv)>2 else td)
    dest.mkdir(exist_ok=True)
    b = pw.chromium.launch(executable_path=which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    p = b.new_page(viewport={'width':1440,'height':900},offline=True)
    p.set_default_timeout(30000)
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.on('console',lambda msg:errors.append(msg.text[:300]) if msg.type=='error' else None)
    p.on('request',lambda req:errors.append(req.url) if req.url.startswith('http') and req.url!='http://localhost/Ringo.html' else None)
    def click(name): p.get_by_role('button',name=name,exact=True).click()
    def title(name): p.get_by_title(name,exact=True).click()
    def settle(): p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
    def save(name,action):
        with p.expect_download() as dl: action()
        dl.value.save_as(dest/name)
    def shot():return p.locator('.photo').evaluate('e=>e.toDataURL()')
    p.route('http://localhost/Ringo.html',lambda route:route.fulfill(path=url,content_type='text/html'))
    p.goto('http://localhost/Ringo.html')
    settle()
    print('offline start',errors,flush=True)
    expect(p.locator('.wait')).to_have_count(0)
    expect(p.get_by_label('预览质量')).to_have_count(0)
    p.wait_for_function("() => { const c = document.querySelector('.photo'); return Math.max(c.width, c.height) === 850 }")
    assert p.locator('.photo').evaluate('c=>[c.width,c.height]') == [567,850]
    assert p.locator('.tile img').evaluate_all('imgs => imgs.every(i => i.naturalWidth * 3 === i.naturalHeight * 2 && i.naturalWidth > 0)')
    p.screenshot(path=dest/'Studio.png')
    assert p.locator('.tile img').count()==8
    p.locator('input[type=file]').set_input_files(str(url.with_name('Portraits.ringo.json')))
    expect(p.locator('.tile.saved')).to_have_count(8)
    title('恢复 双色霓虹')
    click('布光预设')
    settle()
    p.screenshot(path=dest/'Neon.png')
    title('自由视角')
    p.get_by_title('选中 冰蓝').click()
    p.get_by_label('控光附件',exact=True).select_option('snoot')
    title('选中 洋红')
    expect(p.get_by_label('对象名称')).to_have_value('洋红')
    print('sample recovered',errors,flush=True)
    title('新建项目')
    click('确认新建')
    settle()
    p.get_by_label('跟随面部参考点').check()
    expect(p.locator('.field output')).to_have_text('1.64 m')
    expect(p.get_by_label('目标高度数值')).to_have_count(0)
    p.get_by_label('跟随面部参考点').uncheck()
    expect(p.get_by_label('目标高度数值')).to_have_value('1.52')
    settle()
    photo=shot()
    assert len(photo)>50000
    click('拍摄')
    click('布光预设')
    click('双色霓虹')
    settle()
    assert shot()!=photo
    title('独显 冰蓝')
    settle()
    p.locator('.soloTag').click()
    click('拍摄')
    click('对比')
    p.screenshot(path=dest/'Compare.png')
    p.get_by_text('恢复此方案').last.click()
    print('A/B ok',flush=True)
    save('Portrait.jpg',lambda:(click('导出照片'),click('下载 JPG')))
    assert (dest/'Portrait.jpg').stat().st_size>25000
    jpg = b64encode((dest/'Portrait.jpg').read_bytes()).decode()
    assert p.evaluate("""async data => {
        const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), c=>c.charCodeAt(0))]))
        return [image.width, image.height]
    }""",jpg) == [1280,1920]
    click('灯位图')
    expect(p.locator('.paper')).to_contain_text('有效画幅 24.00 × 36.00 mm')
    p.pdf(path=dest/'Lighting.pdf',prefer_css_page_size=True,print_background=True)
    title('关闭')
    print('downloads ok',flush=True)
    click('添加灯具')
    expect(p.locator('.solo')).to_have_count(4)
    title('撤销 ⌘Z')
    expect(p.locator('.solo')).to_have_count(3)
    title('重做 ⇧⌘Z')
    assert p.get_by_label('对象名称').input_value()=='灯具 4'
    title('删除对象')
    p.get_by_label('添加对象').click()
    click('反光板')
    p.get_by_label('对象名称').fill('白板甲')
    save('Studio.ringo.json',lambda:title('保存方案'))
    project=json.loads((dest/'Studio.ringo.json').read_text())
    assert len(project['shots'])==2 and project['scene']['objects'][0]['name']=='白板甲'
    title('新建项目')
    click('确认新建')
    p.locator('input[type=file]').set_input_files(str(dest/'Studio.ringo.json'))
    expect(p.get_by_text('白板甲',exact=True)).to_be_visible()
    p.locator('input[type=file]').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{}'})
    expect(p.get_by_text('白板甲',exact=True)).to_be_visible()
    p.reload()
    expect(p.get_by_text('白板甲',exact=True)).to_be_visible()
    print('history, import, recovery ok',flush=True)
    p.set_viewport_size({'width':1280,'height':720})
    title('俯视图')
    settle()
    plan=p.locator('.left .plan g[data-id]').first.bounding_box()
    x,y=plan['x']+plan['width']/2,plan['y']+plan['height']/2
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+18,y+9,steps=2);p.mouse.up()
    settle()
    assert p.get_by_label('方位角数值').input_value()!='-46'
    title('相对测光')
    expect(p.locator('.meter')).to_have_count(3)
    title('关闭')
    before=shot()
    p.get_by_label('投影图案').select_option('百叶窗')
    settle()
    assert shot()!=before
    title('相机取景')
    title('编辑相机参数')
    expect(p.get_by_label('比例',exact=True)).to_have_value('2:3')
    expect(p.get_by_label('比例',exact=True).locator('option[value="4:5"]')).to_have_count(0)
    p.get_by_label('比例',exact=True).select_option('16:9')
    p.get_by_label('浅景深预演').check()
    settle()
    p.screenshot(path=dest/'Camera.png')
    print('plan drag, lens, DOF ok',errors,flush=True)
    expect(p.locator('.local')).to_have_text('本地已保存')
    raw = '{"version":99,"name":"原始数据"}'
    p.evaluate("v => localStorage.setItem('ringo.studio.2', v)",raw)
    p.reload()
    expect(p.get_by_role('alert')).to_contain_text('已暂停自动保存')
    p.get_by_label('项目名称').fill('恢复测试')
    save('Original.ringo.json',lambda:click('下载原始存档'))
    assert (dest/'Original.ringo.json').read_text() == raw
    click('另存新项目并开启自动保存')
    expect(p.get_by_role('alert')).to_have_count(0)
    p.reload()
    expect(p.get_by_label('项目名称')).to_have_value('恢复测试')
    assert p.evaluate("localStorage.getItem('ringo.studio.2')") == raw
    print('protected recovery ok',errors,flush=True)
    b.close()
    assert not errors
