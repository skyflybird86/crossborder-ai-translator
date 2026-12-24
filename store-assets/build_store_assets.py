#!/usr/bin/env python3
"""
生成 Chrome Web Store 上架素材。

产出：
  store-assets/screenshots/01..05-*.png   1280x800 全出血商店截图（已打码个人信息）
  store-assets/promo/small-promo-440x280.png   小宣传图块（必需）
  store-assets/promo/marquee-1400x560.png      顶部滚动宣传图块（可选）
  extension/icons/icon128-store.png             商店图标（96x96 实际内容 + 16px 透明边）

设计约束（依据 Chrome 官方商店图片规范）：
  - 截图 1280x800 或 640x400，方角、无内边距（全出血）
  - 宣传图 440x280 / 1400x560，避免大��白与浅灰，填满整个区域，缩到一半仍可读
  - 商店图标 128x128，实际画面 96x96，每边 16px 透明内边距
  - 截图不得含个人账号 / Cookie 等隐私信息（店铺名、店铺 ID 一律打码）
"""

import os
import re
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "store-assets", "screenshots")
OUT = os.path.join(ROOT, "store-assets", "store-screenshots")
PROMO = os.path.join(ROOT, "store-assets", "promo")
ICONS = os.path.join(ROOT, "extension", "icons")

os.makedirs(OUT, exist_ok=True)
os.makedirs(PROMO, exist_ok=True)

# ---------- 品牌色（与扩展图标一致的琥珀橙） ----------
BRAND = (245, 158, 11)
BRAND_DEEP = (217, 119, 6)
INK = (15, 23, 42)
INK_SOFT = (71, 85, 105)

FONT_CANDIDATES = [
    "/System/Library/Fonts/PingFang.ttc",
    "/System/Library/Fonts/Hiragino Sans GB.ttc",
    "/System/Library/Fonts/STHeiti Medium.ttc",
    "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
]


def load_font(size, index=0):
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size, index=index)
            except Exception:
                continue
    return ImageFont.load_default()


def find_font(size):
    """标题用粗体，正文用常规；PingFang.ttc index 0=Regular 1=Medium 2=Semibold"""
    for idx in (2, 1, 0):
        f = load_font(size, idx)
        if f is not None and f != ImageFont.load_default():
            return f
    return ImageFont.load_default()


# ---------- 隐私打码 ----------
def blur_region(img, box, radius=9):
    """对指定区域做高斯模糊，抹掉店铺名 / 店铺 ID / 商品 ID 等个人信息。"""
    x0, y0, x1, y1 = [int(v) for v in box]
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(img.width, x1), min(img.height, y1)
    if x1 <= x0 or y1 <= y0:
        return
    region = img.crop((x0, y0, x1, y1)).filter(ImageFilter.GaussianBlur(radius))
    img.paste(region, (x0, y0))


def mask_personal_info(img):
    """
    抹掉左侧 ERP 店铺信息区（店铺名 / 店铺 ID / 店铺商品标题）。
    裁切后该区域在左侧，宽度约占 12% 屏宽，顶部占约 20% 屏高。
    按比例定位，避免写死像素。
    """
    w, h = img.size
    # 左侧整列信息带：店铺名、店铺 ID、店铺商品标题、页签等
    blur_region(img, (0, 0, int(w * 0.125), int(h * 0.20)))
    # 商品 ID 数字行
    blur_region(img, (0, int(h * 0.055), int(w * 0.115), int(h * 0.09)))
    # ERP 顶部标题栏中间的账号/店铺标签
    blur_region(img, (int(w * 0.68), 0, int(w * 0.80), int(h * 0.05)))
    return img


def crop_to_ratio(img, ratio=1280 / 800):
    """
    居中裁切到目标比例。
    扩展侧边栏固定在页面右侧，优先保留右半部分（侧边栏 + ERP 主体），
    仅在必要时向左扩展，避免把侧边栏裁掉。
    """
    w, h = img.size
    cur = w / h
    if cur > ratio:
        # 太宽：按高度定宽，取右侧区域（侧边栏在右边）
        new_w = int(h * ratio)
        left = w - new_w
        return img.crop((left, 0, w, h))
    else:
        new_h = int(w / ratio)
        return img.crop((0, 0, w, new_h))


# ---------- 商店截图 ----------
SHOTS = [
    ("01-collect-images.png", "01-collect.png", "一键采集商品信息与图片",
     "妙手 ERP 商品编辑页一键采集标题、SKU、描述与全部商品图"),
    ("02-text-translate-and-savings.png", "02-text-translate.png", "AI 文本翻译 + 省钱看板",
     "标题 / SKU / 描述本地化，实时显示累计节省金额与实际成本"),
    ("03-batch-image-translate.png", "03-batch-image.png", "批量图片翻译",
     "勾选图片并发翻译，原图与译后成图并排对比"),
    ("04-image-translate-result.png", "04-image-result.png", "译后成图放大预览",
     "保留原排版，商品文案自动替换为目标语种"),
    ("05-upload-to-product-images.png", "05-upload.png", "一键上传到产品图片",
     "译后成图直接提交 ERP 上传队列，无需保存本地"),
]

W, H = 1280, 800


def build_shot(src_name, out_name, title, subtitle):
    img = Image.open(os.path.join(SRC, src_name)).convert("RGB")
    img = crop_to_ratio(img)
    img = img.resize((W, H), Image.LANCZOS)
    img = mask_personal_info(img)

    # 底部渐变条 + 标题（截图须为真实体验，标题条只做辅助标注，不遮挡主体）
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    bar_h = 118
    for i in range(bar_h):
        alpha = int(235 * (i / bar_h) ** 0.75)
        d.line([(0, H - bar_h + i), (W, H - bar_h + i)], fill=(15, 23, 42, alpha))

    f_title = find_font(34)
    f_sub = load_font(19, 0)
    d.text((44, H - 88), title, font=f_title, fill=(255, 255, 255))
    d.text((46, H - 44), subtitle, font=f_sub, fill=(203, 213, 225))

    # 左上角品牌条（带底衬，避免压在浅色 UI 上看不清）
    d.rounded_rectangle([32, 26, 320, 70], radius=8, fill=(15, 23, 42, 205))
    d.rectangle([44, 34, 50, 62], fill=BRAND)
    d.text((60, 36), "跨境多语种 AI 翻译助手", font=load_font(19, 1), fill=(255, 255, 255))

    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    path = os.path.join(OUT, out_name)
    img.save(path, "PNG", optimize=True)
    return path


# ---------- 宣传图 ----------
def promo_base(w, h):
    """渐变底 + 斜向装饰条纹，填满整个区域。"""
    img = Image.new("RGB", (w, h), INK)
    d = ImageDraw.Draw(img, "RGBA")
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(15 + (217 - 15) * t * 0.55)
        g = int(23 + (119 - 23) * t * 0.55)
        b = int(42 + (6 - 42) * t * 0.55)
        d.line([(0, y), (w, y)], fill=(r, g, b))

    # 右下角琥珀色光晕
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([w * 0.52, h * 0.28, w * 1.25, h * 1.5], fill=(245, 158, 11, 70))
    glow = glow.filter(ImageFilter.GaussianBlur(int(min(w, h) * 0.09)))
    img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")

    # 斜条纹装饰
    d = ImageDraw.Draw(img, "RGBA")
    step = max(26, int(w / 22))
    for i in range(-2, w // step + 3):
        x = i * step
        d.polygon([(x, h), (x + step * 0.42, h),
                   (x + step * 0.42 + h * 0.5, 0), (x + h * 0.5, 0)],
                  fill=(255, 255, 255, 8))
    return img


def draw_logo_badge(img, x, y, size):
    """画扩展图标（文 A + 循环箭头）的简化版。"""
    d = ImageDraw.Draw(img, "RGBA")
    d.rounded_rectangle([x, y, x + size, y + size], radius=int(size * 0.22),
                        fill=BRAND)
    f = load_font(int(size * 0.44), 1)
    cx = x + size / 2
    d.text((cx, y + size * 0.46), "文", font=f, fill=(255, 255, 255), anchor="mm")
    fa = load_font(int(size * 0.44), 1)
    d.text((cx + size * 0.26, y + size * 0.46), "A", font=fa, fill=(255, 255, 255), anchor="mm")


def build_small_promo():
    w, h = 440, 280
    img = promo_base(w, h)
    d = ImageDraw.Draw(img, "RGBA")
    draw_logo_badge(img, 28, 28, 46)

    d.text((88, 34), "跨境多语种", font=find_font(27), fill=(255, 255, 255))
    d.text((88, 68), "AI 翻译助手", font=find_font(27), fill=BRAND)

    d.text((28, 136), "商品标题 · 描述 · 商品图", font=load_font(17, 1), fill=(226, 232, 240))
    d.text((28, 162), "一键本地化为当地语言", font=load_font(17, 1), fill=(226, 232, 240))

    langs = ["马来语", "泰语", "越南语", "印尼语"]
    x = 28
    for i, lg in enumerate(langs):
        tw = d.textlength(lg, font=load_font(14, 0))
        d.rounded_rectangle([x, 208, x + tw + 22, 238], radius=15,
                            fill=(245, 158, 11, 55 if i % 2 else 85))
        d.text((x + 11, 215), lg, font=load_font(14, 0), fill=(255, 255, 255))
        x += tw + 30

    path = os.path.join(PROMO, "small-promo-440x280.png")
    img.save(path, "PNG", optimize=True)
    return path


def build_marquee():
    w, h = 1400, 560
    img = promo_base(w, h)
    d = ImageDraw.Draw(img, "RGBA")
    draw_logo_badge(img, 90, 90, 84)

    d.text((200, 96), "跨境多语种 AI 翻译助手", font=find_font(52), fill=(255, 255, 255))
    d.text((200, 172), "商品本地化，图片翻译成本降 90%", font=load_font(30, 1), fill=BRAND)

    items = [
        ("一键采集", "标题 / SKU / 描述 / 商品图"),
        ("AI 文本翻译", "13 种语言本地化文案"),
        ("图片翻译", "保留排版，直连千问模型"),
        ("一键上传", "成图回填 ERP 商品图片"),
    ]
    x0, y0 = 90, 300
    cw, gap = 290, 25
    for i, (t, s) in enumerate(items):
        x = x0 + i * (cw + gap)
        d.rounded_rectangle([x, y0, x + cw, y0 + 150], radius=14,
                            fill=(255, 255, 255, 20), outline=(255, 255, 255, 45), width=2)
        d.text((x + 26, y0 + 32), t, font=find_font(27), fill=(255, 255, 255))
        d.text((x + 26, y0 + 82), s, font=load_font(18, 0), fill=(203, 213, 225))

    d.text((90, 496), "自备 API Key · 数据仅存本机 · 不经过开发者服务器",
           font=load_font(20, 0), fill=(148, 163, 184))

    path = os.path.join(PROMO, "marquee-1400x560.png")
    img.save(path, "PNG", optimize=True)
    return path


# ---------- 商店图标：128x128，实际内容 96x96 居中，四边 16px 透明 ----------
def build_store_icon():
    src = Image.open(os.path.join(ICONS, "icon128.png")).convert("RGBA")
    # 取源图中心 96/128 区域作为实际画面
    side = int(src.width * 96 / 128)
    left = (src.width - side) // 2
    top = (src.height - side) // 2
    inner = src.crop((left, top, left + side, top + side)).resize((96, 96), Image.LANCZOS)
    canvas = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    canvas.paste(inner, (16, 16), inner)
    path = os.path.join(ICONS, "icon128-store.png")
    canvas.save(path, "PNG", optimize=True)
    return path


if __name__ == "__main__":
    print("生成商店截图：")
    for src_name, out_name, title, subtitle in SHOTS:
        p = build_shot(src_name, out_name, title, subtitle)
        print("  ", os.path.relpath(p, ROOT), Image.open(p).size)
    print("生成宣传图：")
    for fn in (build_small_promo, build_marquee):
        p = fn()
        print("  ", os.path.relpath(p, ROOT), Image.open(p).size)
    print("生成商店图标：")
    p = build_store_icon()
    print("  ", os.path.relpath(p, ROOT), Image.open(p).size)
