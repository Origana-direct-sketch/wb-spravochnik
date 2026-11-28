# Справочник применимости WB

Публичная база применимости запчастей к автомобилям Wildberries: ID машин из Автокаталога WB и накопленные привязки «артикул → ID».

Папка одновременно является навыком MultiTool (`SKILL.md`) и git-репозиторием: ассистент читает данные локально, а новые привязки добавляет коммитом.

## Состав

```
data/autokatalog.tsv        Автокаталог WB: ID · Бренд · Модель · Модификация · Год С · Год ДО
data/applicability.tsv      Накопленная применимость: article · wb_id · brand · model · year_from · year_to
data/carsBase.json          Справочник моделей и поколений
scripts/find.cjs            Поиск ID по бренду/модели/годам
scripts/append.cjs          Добавление применимости с валидацией и проверка целостности
scripts/export-applicability.cjs  Экспорт применимости из заполненного «Подборщика WB» (.xlsx)
schema/FORMAT.md            Описание форматов
SKILL.md                    Инструкция для ассистента
```

## Быстрый старт

```bash
# найти ID
multitool-node scripts/find.cjs TOYOTA "^COROLLA" 2015 --ids

# добавить применимость
multitool-node scripts/append.cjs OHF045 392,552,462

# проверить файл
multitool-node scripts/append.cjs --check
```

## Как обновлять

1. Найти ID по каталогу (`find.cjs` или `_autokatalog.tsv` напрямую).
2. Добавить пары `append.cjs` либо пере-экспортировать из Подборщика.
3. `git add -A && git commit -m "add: <артикул> → N ID" && git push`.
4. Записать изменение в `CHANGELOG.md`.

## Источник данных

`data/autokatalog.tsv` — выгрузка Автокаталога Wildberries (бренд, модель, модификация, годы, ID). `data/applicability.tsv` — результат работы над шаблонами «Подборщик WB» для артикулов ORIGANA.

Данные предоставляются «как есть»: справочник фиксирует соответствие «артикул ↔ ID автомобиля в WB» и не подтверждает физическую совместимость деталей.
