'use strict';
const LABS={
 pairs:{title:'Симметрия суммы',controls:[['n','Последнее число',2,30,10]],draw:({n})=>{let w=300/n,rows='';for(let i=0;i<n;i++){let x=20+i*w;rows+=`<rect x="${x}" y="32" width="${w-2}" height="30" rx="2" fill="var(--blue)" opacity=".22"/><rect x="${x}" y="79" width="${w-2}" height="30" rx="2" fill="var(--violet)" opacity=".22"/><path d="M${x+w/2} 63V78" stroke="var(--amber)"/>${n<=16?`<text x="${x+w/2}" y="52" font-size="11">${i+1}</text><text x="${x+w/2}" y="99" font-size="11">${n-i}</text>`:''}`;}return [svg(rows+`<text x="170" y="137" fill="var(--teal)">Каждый столбец: ${n+1}</text>`,150),`Две суммы: ${n} × ${n+1} = ${n*(n+1)}. Одна сумма: ${n*(n+1)/2}.`]}},
 place:{title:'Перенос между слагаемыми',controls:[['a','Первое число',10,100,48],['b','Второе число',10,100,37],['c','Перенести из второго в первое',0,10,2]],draw:({a,b,c})=>{let w=300/(a+b);return[svg(`<text x="170" y="18">Исходная сумма</text>${bar(20,30,a*w,30,'blue')}${bar(20+a*w,30,b*w,30,'violet')}<text x="170" y="80">После переноса ${c}</text>${bar(20,90,(a+c)*w,30,'blue')}${bar(20+(a+c)*w,90,(b-c)*w,30,'violet')}<text x="170" y="145" fill="var(--teal)">Длина не изменилась</text>`,155),`${a} + ${b} = ${a+c} + ${b-c} = ${a+b}.`]}},
 order:{title:'Скобки меняют алгоритм',controls:[['a','Первое число',1,10,3],['b','Второе число',1,10,4],['c','Третье число',1,10,5]],draw:({a,b,c})=>[svg(`<text x="170" y="20">${a} + ${b} × ${c}</text>${bar(48,35,244,38,'blue',.15)}<text x="170" y="59" fill="var(--amber)">${b} × ${c} = ${b*c}</text><text x="170" y="92">${a} + ${b*c} = ${a+b*c}</text><path d="M20 110H320" stroke="var(--line)"/><text x="170" y="134">(${a} + ${b}) × ${c}</text>${bar(48,145,244,38,'violet',.15)}<text x="170" y="169" fill="var(--amber)">${a} + ${b} = ${a+b}</text><text x="170" y="204">${a+b} × ${c} = ${(a+b)*c}</text>`,218),`Без скобок: ${a+b*c}. Со скобками: ${(a+b)*c}.`]},
 area:{title:'Разрежь прямоугольник',controls:[['a','Высота',2,15,13],['b','Первая ширина',2,15,10],['c','Вторая ширина',1,15,7]],draw:({a,b,c})=>{let s=Math.min(280/(b+c),125/a),h=a*s,w=b*s,v=c*s,x=(340-w-v)/2;return[svg(`${bar(x,30,w,h,'blue',.25)}${bar(x+w,30,v,h,'violet',.25)}<text x="${x+w/2}" y="21">${b}</text><text x="${x+w+v/2}" y="21">${c}</text><text x="${x-19}" y="${30+h/2}">${a}</text><text x="${x+w/2}" y="${w<25?179:35+h/2}">${a*b}</text><text x="${x+w+v/2}" y="${v<25?200:35+h/2}">${a*c}</text>`,v<25||w<25?211:170),`${a} × (${b} + ${c}) = ${a*b} + ${a*c} = ${a*(b+c)}.`]}},
 line:{title:'Числовая прямая',controls:[['a','Начало',-10,10,-5],['b','Прибавить',-10,10,8]],draw:({a,b})=>{let lo=Math.min(-10,a,a+b),hi=Math.max(10,a,a+b),x=n=>20+(n-lo)*300/(hi-lo);let ticks='';for(let i=lo;i<=hi;i++){ticks+=`<path d="M${x(i)} 65v7" stroke="var(--muted)"/>${i%2===0?`<text x="${x(i)}" y="88" font-size="9">${i}</text>`:''}`;}return[svg(`<path d="M20 65H320" stroke="var(--muted)"/>${ticks}<path d="M${x(a)} 58Q${(x(a)+x(a+b))/2} 0 ${x(a+b)} 58" stroke="var(--amber)" stroke-width="2" fill="none"/><circle cx="${x(a)}" cy="65" r="5" fill="var(--blue)"/><circle cx="${x(a+b)}" cy="65" r="5" fill="var(--green)"/><text x="${(x(a)+x(a+b))/2}" y="18">${b}</text>`,100),`${a} + (${b}) = ${a+b}. Расстояние от нуля: ${Math.abs(a+b)}.`]}},
 square:{title:'Квадрат растёт слоями',controls:[['n','Сторона квадрата',1,12,5]],draw:({n})=>{let s=130/(n+1),r='';for(let y=0;y<=n;y++)for(let x=0;x<=n;x++)r+=bar(95+x*s,20+y*s,s-1,s-1,x===n||y===n?'amber':'blue',.5);return[svg(r+`<text x="170" y="170">${n}² + ${2*n+1} = ${n+1}²</text>`,183),`${n*n} + ${2*n+1} = ${(n+1)**2}. Новый слой — ${2*n+1} клеток.`]}},
 remainder:{title:'Коробки и остаток',controls:[['n','Предметов',1,60,47],['d','В коробке',2,12,6]],draw:({n,d})=>{let q=Math.floor(n/d),r=n%d,items='';for(let i=0;i<q+(r?1:0);i++){let x=10+(i%10)*32,y=12+Math.floor(i/10)*32;items+=bar(x,y,28,28,i<q?'blue':'amber',.35)+`<text x="${x+14}" y="${y+18}" font-size="11">${i<q?d:r}</text>`;}return[svg(items,Math.max(70,Math.ceil((q+(r?1:0))/10)*32+20)),`${n} = ${d} × ${q} + ${r}. Полных коробок: ${q}; остаток: ${r}.`]}},
 gcd:{title:'От деления к простым множителям',prompt:'Почему 14 делит обе партии, но не является наибольшим общим делителем? Сопоставь одинаковые множители по одному.',
  controls:[['a','Первая партия',2,200,84],['b','Вторая партия',2,200,126]],draw:({a,b})=>{
    function factors(n){
      const list=[];
      for(let p=2;p<=n;p++)while(n%p===0){list.push(p);n/=p}
      return list
    }
    const g=gcd(a,b),l=a*b/g,common=factors(g),row=(n,y,col)=>{
      const digits=common.concat(factors(n/g));
      return `<text x="38" y="${y+5}" font-size="16">${n} =</text>`+
        digits.map((v,i)=>bar(65+37*i,y-15,34,30,i<common.length?'teal':col,.24)+
          `<text x="${82+37*i}" y="${y+5}" font-size="15">${v}</text>`).join('')
    };
    const shared=common.length?common.join(' × '):'1';
    return [svg(`<text x="170" y="20" font-size="15">Общие множители слева</text>`+
      row(a,50,'blue')+row(b,92,'violet')+`<text x="170" y="136" font-size="14">НОД: ${shared} = ${g}</text>`,151),
      `${a} = ${factors(a).join(' × ')}; ${b} = ${factors(b).join(' × ')}. ${common.length?'Совпали '+shared+'.':'Общих простых множителей нет.'} НОД = ${g}; НОК = ${l}. Проверка: ${g} × ${l} = ${a} × ${b}.`]
  }},
 parity:{title:'Чётность в парах',controls:[['a','Первое число',1,15,5],['b','Второе число',1,15,7]],draw:({a,b})=>{let r='';[a,b].forEach((n,j)=>{for(let i=0;i<n;i++){let x=23+i*19,y=23+j*49;r+=`<circle cx="${x}" cy="${y}" r="7" fill="var(--${i===n-1&&n%2?'amber':j?'violet':'blue'})"/>`;if(i%2===1)r+=`<path d="M${x-26} ${y+11}h33" stroke="var(--muted)"/>`;}});return[svg(r,110),`${a} + ${b} = ${a+b}. Остаток при делении суммы на 2: ${(a+b)%2}.`]}},
 fractions:{title:'Одинаковые доли',controls:[['b','Знаменатель первой дроби',2,8,2],['d','Знаменатель второй дроби',2,8,3]],draw:({b,d})=>{let l=b*d/gcd(b,d),r='';[[b,1,15,'blue'],[d,1,59,'violet'],[l,l/b,103,'blue'],[l,l/d,147,'violet']].forEach(([n,k,y,c])=>{for(let i=0;i<n;i++)r+=bar(20+i*300/n,y,300/n-.6,29,i<k?c:'line',i<k?.65:.35);});return[svg(r+`<text x="170" y="197">Общие доли: ${l}</text>`,210),`1/${b} + 1/${d} = ${l/b}/${l} + ${l/d}/${l} = ${l/b+l/d}/${l}.`]}},
 fractionProduct:{title:'Доля от доли',controls:[['a','Выбранные столбцы (из 5)',1,5,2],['c','Выбранные строки (из 6)',1,6,3]],draw:({a,c})=>{let r='';for(let y=0;y<6;y++)for(let x=0;x<5;x++){let color=x<a&&y<c?'teal':x<a?'blue':y<c?'violet':'line';r+=bar(95+x*30,10+y*30,28,28,color,.6);}return[svg(r,200),`${a}/5 × ${c}/6 = ${a*c}/30. Пересечение: ${a*c} клеток из 30.`]}},
 percent:{title:'Изменение базы процента',controls:[['p','Рост, %',0,100,25],['q','Снижение, %',0,100,20]],draw:({p,q})=>{let a=800,b=a*(1+p/100),c=b*(1-q/100),w=300/Math.max(a,b,c);return[svg([a,b,c].map((v,i)=>`<text x="20" y="${15+i*50}" text-anchor="start">${['Начало','После роста','После снижения'][i]}</text>${bar(20,18+i*50,v*w,24,['blue','amber','teal'][i],.6)}<text x="${Math.max(35,20+v*w/2)}" y="${35+i*50}" font-size="10">${fmt(v)}</text>`).join(''),160),`800 → ${fmt(b)} → ${fmt(c)}. Изменение: ${fmt((c/800-1)*100)}%.`]}},
 balance:{title:'Сохраняем равенство',controls:[['a','Количество одинаковых коробок',1,6,3],['x','Вес каждой (кг)',1,10,5],['b','Добавочный груз (кг)',0,10,5],['step','Этап: 0 исходный; 1 убираем груз; 2 делим',0,2,0]],draw:({a,x,b,step})=>{let n=step===2?1:a,left=step===0?b:0,right=step===0?a*x+b:step===1?a*x:x;let r='<path d="M40 105H300M170 105V150M148 150H192" stroke="var(--muted)" stroke-width="3"/>';for(let i=0;i<n;i++)r+=bar(43+i*17,75,15,28,'violet',.6)+`<text x="${50+i*17}" y="93" font-size="10">x</text>`;if(left)r+=`<text x="90" y="65" fill="var(--amber)">+ ${left} кг</text>`;r+=bar(213,66,70,36,'blue',.4)+`<text x="248" y="89">${right} кг</text>`;return[svg(r,165),step===0?`${a}x + ${b} = ${right}`:step===1?`${a}x = ${right} (вычли ${b} из обеих частей)`:`x = ${right} (разделили обе части на ${a})`]}},
 triangle:{title:'Площадь и высота',controls:[['a','Основание',2,12,8],['h','Высота',1,8,5],['t','Положение вершины',-4,16,3]],draw:({a,h,t})=>{let s=13,x=78,y=144,tx=x+t*s,ty=y-h*s;return[svg(`<path d="M15 ${ty}H325" stroke="var(--line)" stroke-dasharray="5 5"/><path d="M15 ${y}H325" stroke="var(--line)"/><polygon points="${x},${y} ${x+a*s},${y} ${tx},${ty}" fill="var(--blue)" fill-opacity=".25" stroke="var(--blue)" stroke-width="2"/><path d="M${tx} ${ty}V${y}" stroke="var(--amber)" stroke-dasharray="4 3"/><text x="${x+a*s/2}" y="164">a = ${a}</text><text x="${tx+19}" y="${(ty+y)/2}">h=${h}</text>`,175),`Площадь = ${a} × ${h} : 2 = ${a*h/2}. Сдвиг вершины её не меняет.`]}},
 model:{title:'Сумма и разность',controls:[['b','Меньшая величина',1,100,30],['d','Разность',0,100,20]],draw:({b,d})=>{let w=300/(b+d);return[svg(`${bar(20,20,b*w,34,'blue',.45)}${bar(20,75,b*w,34,'blue',.45)}${bar(20+b*w,75,d*w,34,'amber',.55)}<text x="${20+b*w/2}" y="42">${b}</text><text x="${20+b*w/2}" y="97">${b}</text>${d?`<text x="${20+(b+d/2)*w}" y="97" font-size="10">+${d}</text>`:''}<text x="170" y="139">Две равные части и разность</text>`,150),`Сумма ${2*b+d}, разность ${d}. Меньшая = (${2*b+d} − ${d}) : 2 = ${b}.`]}},
};
function svg(s,h){return `<svg viewBox="0 0 340 ${h}" role="img" aria-label="Динамическая схема математического примера" xmlns="http://www.w3.org/2000/svg"><g fill="var(--ink)" text-anchor="middle" font-size="13" font-family="system-ui,sans-serif">${s}</g></svg>`}
function bar(x,y,w,h,c,o=.4){return `<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${h}" rx="2" fill="var(--${c})" fill-opacity="${o}" stroke="var(--${c})" stroke-width=".6"/>`}
function gcd(a,b){while(b){[a,b]=[b,a%b]}return a}
function fmt(x){
  if(!x)return '0';
  const rounded=Number(x.toFixed(4));
  if(!rounded)return x.toExponential(2).replace('.',',').replace('e',' × 10^');
  return rounded.toLocaleString('ru-RU',{maximumFractionDigits:4})
}
function probText(part,all){
  return part+'/'+all+(10000*part%all?' ≈ ':' = ')+fmt(part/all)
}
function mountLab(el,key){
  const l=LABS[key];
  if(!l)return;
  const prompt=l.prompt||'Измени один параметр. Предскажи результат перед проверкой.';
  el.innerHTML=`<div class="eyebrow">Интерактивная лаборатория</div>
    <h2>${esc(l.title)}</h2><p>${esc(prompt)}</p>
    <div class="legend"><span class="data">Данные</span><span class="action">Действие / изменение</span><span class="unknown">Вторая величина / неизвестное</span><span class="rule">Связь</span><span class="good">Результат</span></div>
    <div class="drawing"></div>
    <p class="lab-hold" hidden>Схема на паузе. Предскажи, какой станет картинка после изменения чисел.</p>
    ${l.controls.map(([k,t,min,max,v])=>`<label>${esc(t)}: <output data-out="${k}">${v}</output><input aria-label="${esc(t)}" type="range" data-k="${k}" min="${min}" max="${max}" value="${v}"></label>`).join('')}
    <p class="laboutput" aria-live="polite"></p>
    <div class="lab-tools"><button class="freeze-lab" aria-pressed="false">Сначала предскажу</button><button class="resetlab">Сбросить модель</button></div>
    <p class="tiny">Схема показывает принцип. Числа можно менять независимо от условия урока. В десятичных приближениях показываем до четырёх знаков после запятой. Очень малые числа записываем через степень десяти.</p>`;
  const output=el.querySelector('.laboutput'),drawing=el.querySelector('.drawing'),freeze=el.querySelector('.freeze-lab');
  let paused=false;
  function draw(){
    const v={};
    el.querySelectorAll('input').forEach(i=>{v[i.dataset.k]=+i.value;el.querySelector('[data-out="'+i.dataset.k+'"]').textContent=i.value});
    drawing.setAttribute('aria-busy',String(paused));output.hidden=paused;
    freeze.setAttribute('aria-pressed',String(paused));
    freeze.textContent=paused?'Проверить прогноз':'Сначала предскажу';
    el.querySelector('.lab-hold').hidden=!paused;
    if(paused)return;
    const [s,t]=l.draw(v);
    drawing.innerHTML=s;output.textContent=t;
    const image=drawing.querySelector('svg');
    if(image){
      image.setAttribute('aria-label',l.title+'. '+t);
      const labels=[...image.querySelectorAll('text')].map(el=>el.textContent).filter(Boolean);
      if(labels.length){
        const details=document.createElement('details'),summary=document.createElement('summary'),p=document.createElement('p');
        summary.textContent='Прочитать подписи к схеме';p.textContent=labels.join(' · ');
        details.append(summary,p);drawing.append(details)
      }
    }
  }
  el.addEventListener('input',draw);
  freeze.onclick=()=>{paused=!paused;draw()};
  el.querySelector('.resetlab').onclick=()=>{
    paused=false;el.querySelectorAll('input').forEach((i,j)=>i.value=l.controls[j][4]);draw()
  };
  draw()
}
