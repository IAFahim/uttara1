import json, os, pathlib, sys
from playwright.sync_api import sync_playwright
url=os.environ.get('UTTARA_URL','http://127.0.0.1:8783/')
offline=url.startswith('file:')
if not offline and not url.endswith('/'):url+='/'
out=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'evidence');out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
    chromium=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),headless=True,chromium_sandbox=True,args=args)
    record={}
    for label,(w,h) in [('desktop',(1280,720)),('phone',(390,844))]:
        page=chromium.new_page(viewport={'width':w,'height':h},is_mobile=label=='phone',has_touch=label=='phone',reduced_motion='reduce')
        messages=[]
        page.on('pageerror',lambda e:messages.append(str(e)))
        page.on('console',lambda e:messages.append(e.text) if e.type=='error' else None)
        if offline:
            import re
            page.route(re.compile(r'^https?://'),lambda route:route.abort())
        page.goto(url+'?capture=1',timeout=160000)
        page.wait_for_function('window.uttara || (!document.querySelector("#status").hidden && document.querySelector("#status").textContent.includes("could not"))',timeout=160000)
        assert page.evaluate('!!window.uttara'),messages
        assert not messages,messages
        for t in ([0,8,18,28,39.96] if label=='desktop' else [18]):
            page.evaluate('(t)=>uttara.frame(t,.5)',t)
            page.screenshot(path=out/f'{label}-{t}.jpg',type='jpeg',quality=88,timeout=70000)
        page.evaluate('uttara.frame(18,.5)')
        orig=page.evaluate('uttara.state')
        page.get_by_role('button',name='Explore').click()
        page.wait_for_function('uttara.state.detached')
        page.locator('canvas').focus()
        page.keyboard.press('ArrowLeft')
        page.wait_for_function('(x)=>uttara.state.camera[0]!==x',arg=orig['camera'][0])
        page.locator('#light').fill('1')
        page.wait_for_function('uttara.state.light===1')
        changed=page.evaluate('uttara.state')
        assert changed['time']==orig['time']==18 and changed['camera']!=orig['camera'] and not changed['playing']
        page.screenshot(path=out/f'{label}-18-orbit-night.jpg',type='jpeg',quality=88,timeout=70000)
        page.get_by_role('button',name='Rejoin').click()
        page.wait_for_function('!uttara.state.detached')
        page.wait_for_function('(x)=>Math.abs(uttara.state.camera[0]-x)<1e-6',arg=orig['camera'][0])
        assert page.evaluate('uttara.state.time')==18
        page.evaluate('uttara.frame(18,.5)')
        page.wait_for_function('uttara.state.light===.5')
        for i, name in enumerate(['Lakefront buildings','Construction site','Metro entrances','Neighborhood shops']):
            page.get_by_role('button',name='Street views').click()
            assert page.get_by_role('dialog').is_visible()
            page.get_by_role('button',name=name).click()
            page.wait_for_function('(i)=>uttara.state.detached && uttara.state.detail===i',arg=i)
            assert page.evaluate('uttara.state.time')==18
            page.wait_for_function('(name)=>document.querySelector("#chapter").textContent===name',arg=name)
            page.screenshot(path=out/f'{label}-detail-{i}.jpg',type='jpeg',quality=90,timeout=70000)
            if name=='Neighborhood shops':
                target=[1336,3.2,-819]
                distance='target=>Math.hypot(...uttara.state.camera.map((v,i)=>v-target[i]))'
                initial=page.evaluate(distance,target)
                if label=='desktop':
                    page.keyboard.press('Equal')
                else:
                    page.locator('canvas').dispatch_event('wheel',{'deltaY':-60})
                page.wait_for_function('p=>p.before!==Math.hypot(...uttara.state.camera.map((v,i)=>v-p.target[i]))',arg={'before':initial,'target':target})
                after=page.evaluate(distance,target)
                assert 10<=after<initial, (label,initial,after)
                page.screenshot(path=out/f'{label}-shops-zoomed.jpg',type='jpeg',quality=90,timeout=70000)
            page.get_by_role('button',name='Rejoin').click()
            page.wait_for_function('!uttara.state.detached && uttara.state.detail===-1')
        if label=='desktop':
            for i, yaw in enumerate([.66,.72,.78,.80,.82,.88,.94]):
                page.evaluate('(a)=>uttara.frame(14,.5,a)',yaw)
                page.screenshot(path=out/f'bridge-{i}.jpg',type='jpeg',quality=92,timeout=70000)
        assert orig['stats']['entrances']>66000 and orig['stats']['recessedEntrances']>4400
        assert orig['stats']['worksites']>=3 and orig['stats']['streetLamps']>=90 and orig['stats']['metroStairBays']==3 and orig['stats']['metroPlatformStairs']==2
        assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
        page.get_by_role('button',name='About the scene').click()
        assert page.get_by_role('dialog').is_visible()
        page.get_by_role('button',name='Close').click()
        assert not page.get_by_role('dialog').is_visible()
        assert not messages,messages
        record[label]={'viewport':[w,h],'standaloneOffline':offline,'captureSeconds':[0,8,18,28,39.96] if label=='desktop' else [18],
                       'pauseOrbitRelightRejoin':True,'streetViews':4,'shopsZoomMeters':[initial,after],'errors':messages,'counts':orig['stats']}
        page.close()
    (out/'browser.json').write_text(json.dumps(record,indent=2)+'\n')
    print(json.dumps(record))
