"""Independently solve the numeric exercises and check the study bank."""
import argparse
import json
from collections import Counter
from fractions import Fraction as F
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CHAPTERS = {1, 2, 3, 4, 5, 6, 7, 9, 13, 14, 15, 19, 25}


def values():
    q0, q1 = F(100) / F(1, 10), F(100) / F(1, 20)
    remaining = F(110) / F(105, 100)
    annuity = sum(F(1000, 1006) ** t for t in range(1, 121))
    coupon = sum(F(100 + 1000 * (t == 8)) / F(11225, 10000) ** t for t in range(1, 9))
    monthly_outflow = (F(4) - F(1, 5) * 10) / (1 - F(1, 5))
    cash, deposits = F(25), F(100)
    reserves = deposits * (F(1, 5) + F(1, 20))
    return {
        'F09': 100 * (100 + q1 - q0) / q0,
        'F10': 100 * (10 + remaining - 100) / 100,
        'F11': F(300000) / annuity,
        'F12': coupon,
        'F13': 100 * F(8, 102),
        'F23': F(21) / F(115, 100),
        'F24': F(3) * F(107, 100) / (F(18, 100) - F(7, 100)),
        'F28': (10000 - 2 * 500) * F(1, 5) - (2500 - 2 * 500),
        'F29': monthly_outflow,
        'F30': -3000 * F(5, 100),
        'F35': 50 / F(1, 10),
        'F36': (cash + deposits) / (cash + reserves),
        'F37': 0 - 200,
        'F38': 10000 - 5000,
        'F46': 100 * F(1394, 100) * F(310, 100) / F(12989, 100),
        'F47': F(5 * 2, 4),
        'F56': 50 / F(5, 100),
        'F57': 250000 * F(4, 100) / F(6, 100),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sources', type=Path, help='可选，指定本地课程原材料目录核验文件名')
    args = parser.parse_args()
    rows = json.loads((ROOT / 'bank.js').read_text().removeprefix('window.MONEY_EXAM = ').strip().removesuffix(';'))
    assert len({row['id'] for row in rows}) == len(rows)
    assert {r['chapter'] for r in rows} == CHAPTERS
    numeric = {r['id']: r for r in rows if r['type'] == '计算'}
    solutions = values()
    assert set(numeric) == set(solutions)
    for ident, value in solutions.items():
        row = numeric[ident]
        assert abs(float(value) - row['answer']) <= row['tolerance'], ident
    files = {path.name for path in args.sources.rglob('*') if path.is_file()} if args.sources else set()
    for row in rows:
        assert all(row[k] for k in ('prompt','ref','file','title'))
        assert len(set(row['hints'])) == len(set(row['steps'])) == 2
        if 'choices' in row:
            assert len(set(row['choices'])) == len(row['choices'])
            assert all(0 <= idx < len(row['choices']) for idx in row['key'])
            assert len(row['key']) > 1 if row['type'] == '多选' else len(row['key']) == 1
        if args.sources:
            assert row['file'] in files, row['file']
    print(f"核验通过：{len(rows)} 道题、{len(CHAPTERS)} 个核心章、{len(numeric)} 道数值题独立复算。")
    for source, n in Counter(r['source'] for r in rows).items():
        print(f"{source}：{n} 张题卡")


if __name__ == '__main__':
    main()
