"""Структурная карта курса из действующего index.html. Требуется Python 3.10+."""
import argparse, csv, hashlib, json
from pathlib import Path
from collections import Counter

HASHES={
    'const BOOK=': '30f40ccc5484bf38b74f8a41a38986ba44e4f9f218aa9efb276448242db45504',
    ' PARTS=': '55ae29f4c2d8459070eea7c4af6207d29efb194898cdea209c5373984972a0a6',
    'const PLAN51=':'ba3c5d6de82c58845043abcbd385e27d92b2fde2fe1dd66af079f00430f7caeb'
}
def read_array(document,tag):
    raw=document[document.index(tag)+len(tag):]
    value,end=json.JSONDecoder().raw_decode(raw)
    digest=hashlib.sha256(raw[:end].encode()).hexdigest()
    if tag in HASHES:
        require(digest==HASHES[tag],f'Изменились исходные данные {tag} версии 5.2.1')
    print(tag.strip(' ='),digest)
    return value

def require(success,msg):
    if not success: raise ValueError(msg)

def present(*values):
    return all(isinstance(value,str) and value.strip() for value in values)

def safe(value):
    if isinstance(value,str) and value.lstrip().startswith(('=','+','-','@')): return "'"+value
    return value

def inspect(book,parts,plan,added):
    order=[key for p in parts for key in p['ids']]
    trail=[n for stage in plan for n in stage['ns']]
    require(len(order)==len(set(order))==len(book)==178 and set(order)==set(book),'Нарушен состав параграфов')
    require(len(parts)==14 and len(trail)==len(set(trail))==161 and set(trail)==set(range(1,157))|set(range(161,166)),'Нарушен маршрут')
    require(sum(1 for t in plan if t['mock'])==6,'Изменилось число пробных вариантов')
    exam={i for l in book.values() for i in l['exam']}
    require(exam==set(range(1,20)),'Нет полной привязки к №1–19')
    seen={}
    totals=Counter()
    rows=[]
    for n,key in enumerate(order,1):
        l=book[key]
        e=l['ed']
        target=l['pair']
        part=parts[l['chapter']]
        msg=f'§{n}'
        def add(category,question):
            phrase=' '.join(question.casefold().split())
            require(phrase and phrase not in seen, f'{msg} {category}, пустое условие или совпадение с {seen.get(phrase)}')
            seen[phrase]=(n,category)
            totals[category]+=1
        require(l['num']==n and l['id']==key and key in part['ids'],msg+' неверный порядок')
        prior=[book[i]['num'] for i in l['prereq']]
        require(all(prev<n and (n not in trail or prev in trail[:trail.index(n)]) for prev in prior),msg+' нарушен порядок предпосылок')
        require(e['text'] and len(l['steps'])>=3 and present(e['heading'],*e['text'],e['hint'],e['solution'],e['focus'],l['focus'],*l['steps'],l['insight'],l['formula'],l['meaning'],l['trap'],l['proofSolution'],l['reply'],l['solution'],target['feedback']),msg+' неполное объяснение или обратная связь')
        add('пример',l['intro'])
        add('самостоятельная задача',e['q'])
        add('устно',l['mental'])
        add('обоснование',l['proof'])
        add('смена условия',l['extra'])
        require(l['tasks'] and l['delayed'],msg+' нет практики')
        for j,t in enumerate(l['tasks'],1):
            add('числовая задача',t[1])
            require(t[2] is not None and present(t[3],t[4]),msg+' не хватает ключа, решения или подсказки')
            path=l['paths'][str(j)]
            require(len(path)>=2 and path[-1]['t']=='Новая задача',msg+' нет нового задания после разбора')
            require(all(1<=v['back']<=n and present(v['ex'],v['q']) for v in path),msg+' неверная опора разбора')
            add('новое условие после разбора',path[-1]['q'])
        for t in l['delayed']:
            add('повторение',t['question'])
            require(present(t['solution']),msg+' нет решения повторения')
        j=target['j']
        require(1<=j<=len(l['tasks']),msg+' недоступный номер для обратной связи')
        task=l['tasks'][j-1]
        rows.append([n,l['chapter']+1,part['name'],l['title'],'#read/'+key+'/0/0',
            ' · '.join('§'+str(i) for i in prior) or 'Первый параграф',
            trail.index(n)+1 if n in trail else 'Углубление',
            ', '.join('№'+str(x) for x in l['exam']) or 'Без прямой привязки',
            e['heading'],added.get(str(n),'') or e['text'][0],
            l['intro'],len(l['steps']),l['steps'][0],l['insight'],l['formula'],l['meaning'],
            l['trap'],e['focus'],e['q'],e['hint'],len(l['tasks']),j,task[1],task[4],
            'Ответ '+str(target['wrong']),target['feedback'],l['paths'][str(j)][-1]['q'],
            l['proof'],l['extra'],len(l['delayed']),l['delayed'][0]['question']])
    require(totals['числовая задача']==1313 and totals['повторение']==504 and len(seen)==4020,'Изменился состав заданий')
    return rows,totals

columns=['§','Глава','Название главы','Тема','Маршрут в книге','Нужные параграфы','Позиция в порядке подготовки к ЕГЭ','Номера ЕГЭ по карте автора',
 'Вопрос объяснения','Первый абзац','Условие разобранного примера','Шагов','Первый шаг разбора','Ключевая мысль','Краткая запись','Значение записи',
 'Разбираемая ошибка','В бумажной тетради','Задача для самостоятельной попытки','Подсказка по запросу','Числовых заданий','Пример №','Условие из практики','Опора к нему','Пример ошибки','Обратная связь для этого ответа','Новая задача после разбора ошибки',
 'Обоснование','Смена условия','Заданий повторения','Первая задача повторения']

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('source',nargs='?',default='index.html',help='Путь к index.html')
    parser.add_argument('out',nargs='?',default='Карта-параграфов.csv',help='Назначение CSV')
    parser.add_argument('--baseline',action='store_true',help='Проверка версии 5.2.1')
    args=parser.parse_args()
    html=Path(args.source).read_text(encoding='utf-8')
    book,parts,plan=[read_array(html,tag) for tag in HASHES]
    added={} if args.baseline else read_array(html,'const numbersBeforeRule53=')
    if not args.baseline: require(len(added)==21 and all(k.isdigit() and 1<=int(k)<=178 and present(t) for k,t in added.items()),'Потеря числовой опоры')
    rows,totals=inspect(book,parts,plan,added)
    dest=Path(args.out)
    require(dest.suffix.lower()=='.csv','Ожидается имя с расширением .csv')
    with dest.open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.writer(f,delimiter=';')
        w.writerow(columns)
        w.writerows([safe(v) for v in row] for row in rows)
    with dest.open(encoding='utf-8-sig',newline='') as f:
        records=list(csv.reader(f,delimiter=';'))
        require(len(records)==179 and all(len(r)==len(columns) for r in records),'Неверный размер CSV')
    print('14 глав, 178 параграфов, 161 для маршрута подготовки и 17 для углубления, 6 пробных вариантов.')
    print('Число неповторяющихся полных формулировок',sum(totals.values()))
    for k,v in totals.items(): print(k,v)
    # Отрицательная проверка изменяет только распакованный объект в памяти.
    book['unit']['ed']['q']=book['unit']['intro']
    try: inspect(book,parts,plan,added)
    except ValueError as err:
        if 'совпадение' not in str(err): raise
        print('Подмена самостоятельной задачи примером обнаружена.',err)
    else: raise ValueError('Подмена самостоятельной задачи примером пропущена')
if __name__=='__main__':main()
