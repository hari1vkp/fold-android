from playwright.sync_api import sync_playwright
from openpyxl import Workbook
from datetime import datetime
w=Workbook()
s=w.active
s.append(['Date','Narration','Debit','Credit'])
s.append([datetime(2025,3,21),'Cafe',125.50,None])
s.append([datetime(2025,3,23),'Salary',None,35000])
w.save('/tmp/expenses.xlsx')
p=sync_playwright().start()
b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
a=b.new_page(viewport={'width':390,'height':844})
errors=[]
a.on('pageerror',lambda e:errors.append(str(e)))
a.set_default_timeout(3500)
a.goto('http://127.0.0.1:3000/')
click=lambda s:a.get_by_text(s,exact=True).first.click()
ev=a.evaluate
a.get_by_role('button',name='Add',exact=True).click()
a.fill('#amt','12.70')
a.fill('#name','Tea shop')
click('Save transaction')
a.reload()
assert ev('spent')==1270
click('Tea shop')
a.fill('#amt','50')
click('Save changes')
assert ev('spent')==5000
click('Set budget')
a.fill('#limit','4000')
click('Save budget')
assert ev('limit')==400000
def load(f):
 ev('imports()')
 a.set_input_files('#file',f)
 click('Review entries')
 print(ev('pending'))
load('/tmp/expenses.xlsx')
assert ev('pending[0].r.amount')==-12550 and ev('pending[1].r.amount')==3500000
click('Import 2 selected')
assert ev('month')=='2025-03'
load('/tmp/expenses.xlsx')
assert ev('pending.every(t=>!t.checked)')
load({'name':'test.csv','mimeType':'text/csv','buffer':b'Date,Merchant,Amount,Type,Category\n23/01/2024,Taxi,"1,240.50",Expense,Travel\n31/02/2024,Invalid,300,Expense,Food\n2024-02-28,Salary,65000,Income,Salary'})
assert ev('skipped===1&&pending[0].r.amount===-124050&&pending[1].r.amount===6500000')
click('Import 2 selected')
ev('imports()')
a.get_by_text('Paste bank SMS').first.click()
a.fill('#sms','Your a/c XX8910 debited by Rs. 450.50 to Swiggy on 1 Dec. UPI Ref 123456')
click('Review transaction')
assert ev("pending[0].r.amount===-45050 && pending[0].r.name==='Swiggy'")
click('Import 1 selected')
assert ev("!bank(today(),'OTP for Rs 300 paid')&&!bank(today(),'INR 234 debit failed')&&bank(today(),'Rs.4,000 credited to A/c XX123').amount===400000")
ev("sharedSms('INR 35 paid to Cafe on Monday')")
assert a.input_value("#sms") == "INR 35 paid to Cafe on Monday"
click('Review transaction')
assert ev("pending[0].r.amount===-3500 && db.rows.length===6")
ev("hide()")
ev('settings()')
click('White')
a.reload()
assert ev('db.light && db.rows.length===6')
ev('sample();db.light=false;render()')
a.screenshot(path='/tmp/dark.png')
ev('db.light=true;render()')
a.screenshot(path='/tmp/light.png')
for width in [320,390,480]:
 a.set_viewport_size({'width':width,'height':720})
 for tab in [0,1,3,4]:
  ev('go('+str(tab)+')')
  assert ev('document.documentElement.scrollWidth<=innerWidth')
print(errors)
assert not errors
b.close()
