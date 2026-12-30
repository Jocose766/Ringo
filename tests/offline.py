"""Run against the portable build using Python Playwright and a local Chromium."""
from pathlib import Path
from tempfile import TemporaryDirectory
from shutil import which
from base64 import b64encode
from subprocess import check_output
import re
import json
import sys
from playwright.sync_api import sync_playwright, expect

def check_keyboard(p):
    shots = p.locator('.tabs b')
    checkbox = p.get_by_label('蜂巢', exact=True)
    checkbox.press('Space')
    expect(checkbox).to_be_checked()
    checkbox.press('Space')
    expect(checkbox).not_to_be_checked()
    p.get_by_label('功率', exact=True).press('Space')
    p.get_by_label('控光附件', exact=True).press('Space')
    p.keyboard.press('Escape')
    name = p.get_by_label('对象名称')
    name.press('End')
    name.press('Space')
    expect(name).to_have_value('主光 ')
    name.press('Backspace')
    name.press('Delete')
    expect(name).to_have_value('主光')
    expect(p.locator('.solo')).to_have_count(3)
    p.get_by_title('使用帮助', exact=True).click()
    p.evaluate("document.activeElement.blur()")
    p.keyboard.press('Space')
    p.keyboard.press('Delete')
    expect(p.locator('.solo')).to_have_count(3)
    expect(shots).to_have_text('0')
    p.keyboard.press('Escape')
    p.get_by_role('button', name='经典三点', exact=True).focus()
    p.keyboard.press('Tab')
    side = p.get_by_role('button', name='单灯侧光', exact=True)
    expect(side).to_be_focused()
    p.keyboard.press('Space')
    expect(side).to_be_focused()
    expect(p.locator('.solo')).to_have_count(1)
    expect(shots).to_have_text('0')
    side.click()
    p.evaluate("""() => {
        for (const key of [' ', 'Delete', 'Backspace']) {
            for (const options of [{isComposing: true}, {keyCode: 229}, {repeat: true}, {canceled: true}]) {
                const event = new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true, ...options})
                if (options.canceled) event.preventDefault()
                document.body.dispatchEvent(event)
            }
        }
    }""")
    expect(shots).to_have_text('0')
    expect(p.locator('.solo')).to_have_count(1)
    p.keyboard.press('Space')
    expect(shots).to_have_text('1')
    expect(p.locator('.tile.saved')).to_have_count(1)
    print('keyboard and single-side ok', flush=True)

def check_plan(p, dest, project):
    scene = project['scene']
    project.update(name='长项目名' * 12, shots=[])
    scene['camera'].update(azimuth=90, offset=0)
    scene['objects'] = [dict(scene['objects'][0], name='遮光板', kind='flag')]
    scene['lights'] = [
        dict(scene['lights'][0], name=f'第{i+1}灯' + '长灯名' * 15,
             azimuth=i * 40 - 150, gobo='百叶窗', grid=True, followFace=True,
             enabled=i != 0, intensity=0 if i == 1 else 50)
        for i in range(8)
    ]
    scene['people'] = [
        dict(scene['people'][0], name=f'人物{i+1}' + '甲' * 45, x=i, z=i % 2, turn=-25, lean=12, nod=8)
        for i in range(4)
    ]
    p.locator('input[type=file]').set_input_files({
        'name':'plan.json', 'mimeType':'application/json', 'buffer':json.dumps(project).encode()
    })
    expect(p.locator('.solo')).to_have_count(8)
    diagram = p.get_by_role('button', name='灯位图', exact=True)
    diagram.click()
    paper = p.locator('.paper')
    expect(paper).to_contain_text('单灯预览 关')
    expect(paper).to_contain_text('有效灯 6 盏')
    lights = paper.locator('.lamps tbody tr')
    expect(lights).to_have_count(8)
    for i, status in enumerate(['（关）','零功率'] + ['计算阴影'] * 4 + ['不计阴影'] * 2):
        expect(lights.nth(i)).to_contain_text(status)
        expect(lights.nth(i)).to_contain_text('百叶窗')
    people = paper.locator('.actors tbody tr')
    expect(people).to_have_count(4)
    assert people.last.locator('td').all_text_contents()[3:] == ['1.77', '0°', '-25°', '8°', '12°']
    p.emulate_media(media='print')
    assert paper.evaluate("""e => [e, ...e.querySelectorAll('th, td, p, h2')].every(
        x => x.scrollWidth <= x.clientWidth + 1)""")
    pdf = dest/'FullPlan.pdf'
    p.pdf(path=pdf, prefer_css_page_size=True, print_background=True)
    p.emulate_media(media='screen')
    if which('pdfinfo') and which('pdftotext'):
        info = check_output(['pdfinfo', pdf], text=True)
        assert re.search(r'^Pages:\s+1$', info, re.M) and '(A4)' in info, info
        content = ''.join(check_output(['pdftotext', '-layout', pdf, '-'], text=True).split())
        assert content.count('长') == 12 + 8 * 15 and content.count('甲') == 4 * 45
        for value in ['第8灯', '百叶窗', '人物4', '1.77', '-25°', '12°', '遮光板', '请在现场测光']:
            assert value in content, (value, content)
    p.get_by_title('关闭', exact=True).click()
    p.locator('.solo').last.click()
    diagram.click()
    expect(paper).to_contain_text('单灯预览 开（第 8 灯）')
    expect(lights.last).to_contain_text('计算阴影')
    expect(lights.filter(has_text='（关）')).to_have_count(7)
    p.get_by_title('关闭', exact=True).click()
    print('full A4 plan and solo ok', flush=True)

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
    assert p.locator('.tile img').evaluate_all('imgs => imgs.every(i => i.naturalWidth === 320 && i.naturalHeight === 480)')
    p.screenshot(path=dest/'Studio.png')
    assert p.locator('.tile img').count()==8
    check_keyboard(p)
    p.locator('input[type=file]').set_input_files(str(url.with_name('Portraits.ringo.json')))
    expect(p.locator('.tile.saved')).to_have_count(8)
    title('恢复 单灯侧光')
    expect(p.get_by_label('跟随面部参考点')).to_be_checked()
    expect(p.locator('.solo')).to_have_count(1)
    title('恢复 色彩杂志')
    click('布光预设')
    settle()
    p.screenshot(path=dest/'ColorEditorial.png')
    title('自由视角')
    p.get_by_title('选中 青蓝背景光').click()
    p.get_by_label('控光附件',exact=True).select_option('snoot')
    title('选中 洋红轮廓光')
    expect(p.get_by_label('对象名称')).to_have_value('洋红轮廓光')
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
    click('色彩杂志')
    settle()
    assert shot()!=photo
    title('独显 青蓝背景光')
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
    check_plan(p, dest, project)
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
