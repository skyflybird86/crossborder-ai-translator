#!/usr/bin/env python3
"""
把 PRIVACY.md 转成适合 GitHub Pages 托管的独立 HTML 页面。

Chrome Web Store 要求隐私政策必须是公网可访问的 HTTPS URL，
内容需与后台数据披露、权限理由逐条对应。
"""

import html
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "PRIVACY.md")
OUT_DIR = os.path.join(ROOT, "docs")
OUT = os.path.join(OUT_DIR, "privacy.html")

CSS = """
:root { --ink:#0f172a; --soft:#475569; --line:#e2e8f0; --brand:#d97706; }
* { box-sizing: border-box; }
body {
  margin: 0; padding: 0;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
  color: var(--ink); background: #f8fafc; line-height: 1.75; font-size: 15px;
}
.wrap { max-width: 860px; margin: 0 auto; padding: 48px 24px 80px; }
header { border-bottom: 2px solid var(--line); padding-bottom: 20px; margin-bottom: 32px; }
h1 { font-size: 28px; margin: 0 0 12px; }
.meta { font-size: 13px; color: var(--soft); margin: 3px 0; }
.meta b { color: var(--ink); }
h2 { font-size: 20px; margin: 34px 0 12px; padding-left: 11px; border-left: 4px solid var(--brand); }
h3 { font-size: 16px; margin: 22px 0 8px; }
p { margin: 10px 0; }
ul, ol { margin: 10px 0; padding-left: 24px; }
li { margin: 5px 0; }
strong, b { color: var(--ink); }
code {
  background: #f1f5f9; padding: 1px 6px; border-radius: 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px;
}
a { color: #2563eb; word-break: break-all; }
table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 14px; }
th, td { border: 1px solid var(--line); padding: 9px 12px; text-align: left; vertical-align: top; }
th { background: #f1f5f9; font-weight: 600; }
hr { border: 0; border-top: 1px solid var(--line); margin: 30px 0; }
blockquote {
  margin: 14px 0; padding: 12px 16px; background: #fffbeb;
  border-left: 4px solid var(--brand); border-radius: 0 6px 6px 0;
}
footer { margin-top: 44px; padding-top: 18px; border-top: 1px solid var(--line); font-size: 13px; color: var(--soft); }
@media (max-width: 600px) {
  .wrap { padding: 28px 16px 56px; }
  h1 { font-size: 23px; }
  body { font-size: 14px; }
}
"""


def inline(text):
    """行内 Markdown -> HTML"""
    t = html.escape(text)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(?<!\*)\*([^*\n]+)\*(?!\*)", r"<em>\1</em>", t)
    t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2" target="_blank" rel="noreferrer">\1</a>', t)
    return t


def convert(md):
    lines = md.split("\n")
    out, i = [], 0
    while i < len(lines):
        ln = lines[i]

        # 表格
        if ln.strip().startswith("|") and i + 1 < len(lines) and re.match(r"^\|[\s:|-]+\|$", lines[i + 1].strip()):
            head = [c.strip() for c in ln.strip().strip("|").split("|")]
            i += 2
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            out.append("<table><thead><tr>")
            out += [f"<th>{inline(c)}</th>" for c in head]
            out.append("</tr></thead><tbody>")
            for r in rows:
                out.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>")
            out.append("</tbody></table>")
            continue

        # 标题
        m = re.match(r"^(#{1,6})\s+(.*)$", ln)
        if m:
            lvl, txt = len(m.group(1)), m.group(2).strip()
            if lvl == 1:
                out.append(f"<h1>{inline(txt)}</h1>")
            else:
                out.append(f"<h{lvl}>{inline(txt)}</h{lvl}>")
            i += 1
            continue

        # 分隔线
        if re.match(r"^-{3,}$", ln.strip()):
            out.append("<hr>")
            i += 1
            continue

        # 引用
        if ln.strip().startswith(">"):
            buf = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                buf.append(lines[i].strip().lstrip(">").strip())
                i += 1
            out.append(f"<blockquote>{inline(' '.join(buf))}</blockquote>")
            continue

        # 列表
        if re.match(r"^\s*[-*]\s+", ln):
            items = []
            while i < len(lines) and re.match(r"^\s*[-*]\s+", lines[i]):
                items.append(re.sub(r"^\s*[-*]\s+", "", lines[i]))
                i += 1
            out.append("<ul>" + "".join(f"<li>{inline(x)}</li>" for x in items) + "</ul>")
            continue

        if re.match(r"^\s*\d+\.\s+", ln):
            items = []
            while i < len(lines) and re.match(r"^\s*\d+\.\s+", lines[i]):
                items.append(re.sub(r"^\s*\d+\.\s+", "", lines[i]))
                i += 1
            out.append("<ol>" + "".join(f"<li>{inline(x)}</li>" for x in items) + "</ol>")
            continue

        # 空行
        if not ln.strip():
            i += 1
            continue

        # 段落
        buf = []
        while i < len(lines) and lines[i].strip() and not re.match(r"^\s*([-*]\s+|\d+\.\s+|#{1,6}\s+|>|\|)", lines[i]) \
                and not re.match(r"^-{3,}$", lines[i].strip()):
            buf.append(lines[i].strip())
            i += 1
        if buf:
            out.append(f"<p>{inline(' '.join(buf))}</p>")
        else:
            i += 1
    return "\n".join(out)


if __name__ == "__main__":
    md = open(SRC, encoding="utf-8").read()
    body = convert(md)
    page = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>隐私政策 · 跨境多语种 AI 翻译助手</title>
<meta name="description" content="跨境多语种 AI 翻译助手 Chrome 扩展的隐私政策：数据处理类型、第三方服务、权限用途与数据删除方式。">
<link rel="canonical" href="https://skyflybird86.github.io/crossborder-ai-translator/privacy.html">
</head>
<body>
<div class="wrap">
{body}
<footer>
本页面由本扩展的 GitHub 仓库自动生成，源文件为仓库根目录的 <code>PRIVACY.md</code>。<br>
仓库地址：<a href="https://github.com/skyflybird86/crossborder-ai-translator" target="_blank" rel="noreferrer">skyflybird86/crossborder-ai-translator</a>
</footer>
</div>
</body>
</html>
"""
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(page)
    print("written:", os.path.relpath(OUT, ROOT), len(page), "bytes")
