"""Single source: master.css. Run: python3 build.py  -> injects into prototype, writes canvas vsc.css, refreshes board snapshots (after cap.js)."""
import re,json,sys
P='/home/claude/proto/index.html'
CV='/tmp/claude-0/-home-claude/d880e903-5e0c-54e8-aa2c-b8d7664c3440/scratchpad/cv/project/'
css=open('/home/claude/design/master.css').read()
t=open(P).read()
t=re.sub(r'/\*MASTER-START\*/.*?/\*MASTER-END\*/','/*MASTER-START*/\n'+css.replace('\\','\\\\')+'\n/*MASTER-END*/',t,flags=re.S)
open(P,'w').write(t)
extra="""
/* canvas wrapper + legacy aliases for the Palette board */
.board{position:relative;overflow:hidden;transform:translateZ(0);background:var(--bg)}
.board .app{min-height:100%}
:root{--ink:var(--fg);--on-ink:#fff;--sky-soft:var(--acc-s);--link:var(--ember);--line-strong:var(--line3);--progress:var(--prog);--font-sans:var(--font);--font-head:var(--head)}
.cap{font:700 12px var(--font);letter-spacing:.14em;text-transform:uppercase;color:var(--ember)}
"""
open(CV+'vsc.css','w').write(css+extra)
snaps=json.load(open('/tmp/claude-0/snaps.json'))
M={'Main':'home','Stock':'stock','Menu':'menu','Orders':'orders','More':'more','Suppliers':'sub_suppliers','CupSizes':'sub_cups','Invoices':'sub_invoices','Reports':'sub_reports','History':'sub_history','StartCounting':'m_count','UploadInvoice':'m_upload','CheckInvoice':'m_check','EditItem':'m_sitem','ImportMenu':'m_import','MenuItem':'m_item','EditRecipe':'m_recipe','LogSale':'m_sale','NewOrder':'m_order','SupplierDays':'m_supe','EditCup':'m_cup'}
for n,s in M.items():
    f=CV+n+'.dc.html';x=open(f).read()
    x=re.sub(r'(<div class="board"[^>]*>\n).*?(\n</div>\n</x-dc>)',lambda m:m.group(1)+snaps[s].replace('\\','\\\\')+m.group(2),x,flags=re.S)
    open(f,'w').write(x)
print('built')
