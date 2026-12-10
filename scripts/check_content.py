"""Check links in the shipped HTML and the MathML generated for course readings."""
import json
import re
from html import entities
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
PAGES = [ROOT / name for name in ('打开货金图谱.html', 'dist/index.html', 'labs/index.html', 'exam/index.html', 'exam/review.html')]


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if 'id' in values:
            self.ids.add(values['id'])
        for key in ('href', 'src'):
            if key in values:
                self.urls.append(values[key])


def strings(data):
    if isinstance(data, dict):
        for value in data.values():
            yield from strings(value)
    elif isinstance(data, list):
        for value in data:
            yield from strings(value)
    elif isinstance(data, str):
        yield data


def entity_as_number(match):
    name = match.group(1)
    return '&#' + str(entities.name2codepoint[name]) + ';' if name in entities.name2codepoint else match[0]


def main():
    links = 0
    for page in PAGES:
        doc = Links()
        doc.feed(page.read_text())
        for href in doc.urls:
            url = urlsplit(href)
            if url.scheme == 'data':
                continue
            assert not url.scheme and not url.netloc and not url.path.startswith('/'), (page.name, href)
            if url.path:
                assert (page.parent / unquote(url.path)).is_file(), (page.name, href)
            links += 1
    book = json.loads((ROOT / 'data/book-map.json').read_text())
    units = json.loads((ROOT / 'data/units.json').read_text())
    formulas = 0
    for text in strings([book, units]):
        assert 'katex-error' not in text and '$$' not in text
        blocks = re.findall(r'<math\b.*?</math>', text, re.S)
        assert len(blocks) == len(re.findall(r'<math\b', text)) == text.count('</math>')
        for block in blocks:
            math = ElementTree.fromstring(re.sub(r'&([A-Za-z]+);', entity_as_number, block))
            assert len(math) > 0
            formulas += 1
    assert formulas > 0
    print(f'{len(PAGES)} 个入口、{links} 个资源或导航引用、{formulas} 处课程 MathML 通过检查。')


if __name__ == '__main__':
    main()
