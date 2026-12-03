# -*- coding: utf-8 -*-
"""Plan imprimable (A4) - Cuisine verte, mur 2 - redessiné d'après la photo du plan.
Cotes en cm. Lancer : python3 gen_cuisine_verte_mur2.py  -> cuisine-verte-mur2.pdf
Les cotes douteuses (non sommées ou illisibles sur la photo) sont en rouge avec « ? ».
"""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor, black, white
from reportlab.pdfgen import canvas

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cuisine-verte-mur2.pdf")
PW, PH = A4  # points

C_FACADE = HexColor("#A9CF8B")
C_FACADE_EDGE = HexColor("#3E5B33")
C_DARK = HexColor("#2F4A38")
C_DARK2 = HexColor("#22362A")
C_TILE_BG = HexColor("#E4F0D8")
C_TILES = [HexColor("#2BA3A0"), HexColor("#E6DC7A"), HexColor("#8CC6A0"), HexColor("#C9E3B5")]
C_LV = HexColor("#C9D3CF")
C_STRIP = HexColor("#9FD2C4")
C_DIM = HexColor("#1A1A1A")
C_DOUBT = HexColor("#D0021B")

TOTAL_W, TOTAL_H = 230, 340

# ---------------- géométrie (cm, origine en bas à gauche) ----------------
# Hauteurs : bas 20 / bloc bas 90 / hauts 170 / bandeau 60 = 340
Y_PL, Y_BAS, Y_HAUT, Y_BAND = 20, 110, 280, 340
# Largeurs : gauche 30 + 24 + 2 + 24 = 80 ; crédence 60 ; montant 4 (déduit) ; droite 46 + 2 + 30 + 8 = 86
X_C1, X_C2a, X_C2b, X_CRED, X_CRED_E, X_R = 30, 54, 56, 80, 140, 144
X_R46, X_R30, X_R8 = 190, 192, 222
# rangées gauche (du haut) : 55 / 1 / 25 / 1 / 62 / 1 / 25
L_ROWS = [(225, 280), (199, 224), (136, 198), (110, 135)]
# colonne droite (du haut) : jeu 2 / 50 / 2 / 50 / 2 / LV 62 / 2
R_ROWS = [(228, 278), (176, 226)]
LV = (112, 174)

facades = []  # (x0, y0, x1, y1, couleur, étiquette)


def build():
    f = facades
    f.append((0, Y_BAND - 60, 230, Y_BAND, C_FACADE, "Bandeau haut"))
    f.append((0, 0, 230, Y_PL, C_FACADE, "Bandeau bas / plinthe"))
    f.append((0, Y_PL, 24, Y_BAS, C_FACADE, "B1"))
    f.append((26, Y_PL, 50, Y_BAS, C_FACADE, "B2"))
    for i, (y0, y1) in enumerate(L_ROWS):
        f.append((0, y0, X_C1, y1, C_FACADE, "H%d" % (i * 3 + 1)))
        f.append((X_C1, y0, X_C2a, y1, C_FACADE, "H%d" % (i * 3 + 2)))
        f.append((X_C2b, y0, X_CRED, y1, C_FACADE, "H%d" % (i * 3 + 3)))
    for j, (y0, y1) in enumerate(R_ROWS):
        f.append((X_R, y0, X_R46, y1, C_FACADE, "D%d" % (j * 2 + 1)))
        f.append((X_R30, y0, X_R8, y1, C_FACADE, "D%d" % (j * 2 + 2)))


def T(ox, oy, s):
    """retourne fonctions cm -> points"""
    return (lambda x: ox + x * s * mm), (lambda y: oy + y * s * mm)


def draw_tiles(c, X, Y, s, x0, y0, x1, y1):
    c.saveState()
    p = c.beginPath()
    p.rect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0))
    c.clipPath(p, stroke=0, fill=0)
    c.setFillColor(C_TILE_BG)
    c.rect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0), stroke=0, fill=1)
    d = 7.5  # cm pas des losanges
    k = 0
    yy = y0 - d
    row = 0
    while yy < y1 + d:
        xx = x0 - d + (d / 2 if row % 2 else 0)
        while xx < x1 + d:
            col = C_TILES[(k * 7 + row * 3) % len(C_TILES)]
            c.setFillColor(col)
            c.setStrokeColor(white)
            c.setLineWidth(0.4)
            pa = c.beginPath()
            cx, cy = xx, yy
            pa.moveTo(X(cx), Y(cy + d / 2 * 0.95))
            pa.lineTo(X(cx + d / 2 * 0.95), Y(cy))
            pa.lineTo(X(cx), Y(cy - d / 2 * 0.95))
            pa.lineTo(X(cx - d / 2 * 0.95), Y(cy))
            pa.close()
            c.drawPath(pa, stroke=1, fill=1)
            xx += d
            k += 1
        yy += d / 2
        row += 1
    c.restoreState()


def draw_elevation(c, X, Y, s, labels=True, clip=None):
    lw = 0.8 if s < 0.8 else 1.0
    c.setLineJoin(1)
    # fond = joints (mur)
    c.setFillColor(HexColor("#5E6F55"))
    c.rect(X(0), Y(0), X(230) - X(0), Y(340) - Y(0), stroke=0, fill=1)
    for (x0, y0, x1, y1, col, lab) in facades:
        c.setFillColor(col)
        c.setStrokeColor(C_FACADE_EDGE)
        c.setLineWidth(lw)
        c.rect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0), stroke=1, fill=1)
        if labels and not lab.startswith("Bandeau"):
            c.setFillColor(HexColor("#2E4A25"))
            c.setFont("Helvetica-Bold", 7 if s < 0.8 else 9)
            c.drawString(X(x0) + 1.2 * mm, Y(y1) - 3.2 * mm * (1 if s < 0.8 else 1.2), lab)
    # bloc bas sombre 180 x 90 (four / plaque)
    c.setFillColor(C_DARK)
    c.setStrokeColor(C_DARK2)
    c.rect(X(50), Y(Y_PL), X(230) - X(50), Y(Y_BAS) - Y(Y_PL), stroke=1, fill=1)
    # séparation indicative des deux façades (non cotée sur le plan)
    c.setStrokeColor(HexColor("#5E7E66"))
    c.setDash(3, 2)
    c.line(X(158), Y(Y_PL + 2), X(158), Y(Y_BAS - 2))
    c.setDash()
    # carré noir (plaque / commande) et poignées
    c.setFillColor(HexColor("#111111"))
    c.rect(X(76), Y(84), X(98) - X(76), Y(104) - Y(84), stroke=0, fill=1)
    c.setStrokeColor(HexColor("#111111"))
    c.setLineWidth(2.2 if s < 0.8 else 3)
    c.line(X(62), Y(31), X(141), Y(31))
    c.line(X(164), Y(36), X(164), Y(102))
    # crédence 60 x 170
    draw_tiles(c, X, Y, s, X_CRED, Y_BAS, X_CRED_E, Y_HAUT)
    c.setStrokeColor(C_FACADE_EDGE)
    c.setLineWidth(lw)
    c.rect(X(X_CRED), Y(Y_BAS), X(X_CRED_E) - X(X_CRED), Y(Y_HAUT) - Y(Y_BAS), stroke=1, fill=0)
    # robinet (indicatif)
    c.setStrokeColor(HexColor("#222222"))
    c.setLineWidth(2 if s < 0.8 else 3)
    c.line(X(136), Y(150), X(136), Y(258))
    c.line(X(110), Y(205), X(136), Y(205))
    # montant / bande claire entre crédence et colonne droite
    c.setFillColor(C_STRIP)
    c.setStrokeColor(C_FACADE_EDGE)
    c.setLineWidth(lw)
    c.rect(X(X_CRED_E), Y(Y_BAS), X(X_R) - X(X_CRED_E), Y(Y_HAUT) - Y(Y_BAS), stroke=1, fill=1)
    # bande sombre 8 à droite des portes hautes
    c.setFillColor(C_DARK)
    c.rect(X(X_R8), Y(LV[1] + 2), X(230) - X(X_R8), Y(278) - Y(LV[1] + 2), stroke=1, fill=1)
    # lave-vaisselle (niche 86 x 62)
    c.setFillColor(C_LV)
    c.setStrokeColor(HexColor("#556660"))
    c.rect(X(X_R), Y(LV[0]), X(230) - X(X_R), Y(LV[1]) - Y(LV[0]), stroke=1, fill=1)
    c.setFillColor(HexColor("#2C3A35"))
    c.rect(X(X_R + 3), Y(LV[0] + 4), X(222) - X(X_R + 3), Y(LV[1] - 4) - Y(LV[0] + 4), stroke=0, fill=1)
    c.setStrokeColor(HexColor("#A9B8B2"))
    c.setLineWidth(0.6)
    for i in range(10):
        xx = X_R + 30 + i * 4.5
        c.line(X(xx), Y(LV[0] + 10), X(xx), Y(LV[1] - 10))
    c.setFillColor(HexColor("#DDE6E2"))
    c.circle(X(X_R + 12), Y(160), 4.5 * s * mm, stroke=0, fill=1)
    c.circle(X(X_R + 12), Y(140), 4.5 * s * mm, stroke=0, fill=1)
    c.setFont("Helvetica-Bold", 7 if s < 0.8 else 9)
    c.setFillColor(white)
    c.drawCentredString(X(X_R + 43), Y(LV[0] + 6), "LAVE-VAISSELLE")
    # textes zones
    c.setFont("Helvetica-Bold", 7 if s < 0.8 else 9)
    c.setFillColor(white)
    c.drawCentredString(X(140), Y(62), "BLOC BAS 180 x 90")
    c.setFont("Helvetica", 6 if s < 0.8 else 8)
    c.drawCentredString(X(140), Y(62) - 3 * mm, "(four / plaque - façades sombres)")
    c.setFillColor(HexColor("#2E4A25"))
    c.setFont("Helvetica-Bold", 8 if s < 0.8 else 10)
    c.drawCentredString(X(115), Y(310), "BANDEAU HAUT")
    c.drawCentredString(X(115), Y(10) - 1.2 * mm, "BANDEAU BAS / PLINTHE")
    c.setFillColor(HexColor("#0E4F4D"))
    c.setFont("Helvetica-Bold", 7 if s < 0.8 else 9)
    w = c.stringWidth("CRÉDENCE", "Helvetica-Bold", 7 if s < 0.8 else 9)
    c.setFillColor(white)
    c.rect(X(110) - w / 2 - 1, Y(118) - 2, w + 2, (7 if s < 0.8 else 9) + 2, stroke=0, fill=1)
    c.setFillColor(HexColor("#0E4F4D"))
    c.drawCentredString(X(110), Y(118), "CRÉDENCE")


# ---------------- cotation ----------------
def _tick(c, x, y):
    d = 1.1 * mm
    c.line(x - d, y - d, x + d, y + d)


def chain_h(c, X, Y, xs, y_cm, off_mm, texts, doubt=(), fs=7, above=True):
    """chaîne horizontale : xs = positions cm, texts = libellés des segments"""
    yy = Y(y_cm) + off_mm * mm
    c.setStrokeColor(C_DIM)
    c.setLineWidth(0.35)
    c.line(X(xs[0]), yy, X(xs[-1]), yy)
    for x in xs:
        c.line(X(x), Y(y_cm) + (0.8 if off_mm > 0 else -0.8) * mm, X(x), yy + (1.2 if off_mm > 0 else -1.2) * mm)
        _tick(c, X(x), yy)
    small_flip = 0
    for i, t in enumerate(texts):
        if t is None:
            continue
        a, b = X(xs[i]), X(xs[i + 1])
        bad = i in doubt
        c.setFillColor(C_DOUBT if bad else C_DIM)
        c.setFont("Helvetica-Bold", fs)
        w = c.stringWidth(t, "Helvetica-Bold", fs)
        mid = (a + b) / 2
        if w + 1.5 > (b - a):
            small_flip += 1
            dy = (2.6 + 3.0 * (small_flip % 2)) * mm
            ty = yy + (dy if above else -dy - fs * 0.7)
            c.setLineWidth(0.25)
            c.line(mid, yy, mid, ty - 0.5 if above else ty + fs * 0.8)
            c.drawCentredString(mid, ty, t)
        else:
            c.drawCentredString(mid, yy + 0.9 * mm if above else yy - fs * 0.85 - 0.6 * mm, t)


def chain_v(c, X, Y, ys, x_cm, off_mm, texts, doubt=(), fs=7, left=True):
    xx = X(x_cm) + off_mm * mm
    c.setStrokeColor(C_DIM)
    c.setLineWidth(0.35)
    c.line(xx, Y(ys[0]), xx, Y(ys[-1]))
    for y in ys:
        c.line(X(x_cm) + (0.8 if off_mm > 0 else -0.8) * mm, Y(y), xx + (1.2 if off_mm > 0 else -1.2) * mm, Y(y))
        _tick(c, xx, Y(y))
    flip = 0
    for i, t in enumerate(texts):
        if t is None:
            continue
        a, b = Y(ys[i]), Y(ys[i + 1])
        bad = i in doubt
        c.setFillColor(C_DOUBT if bad else C_DIM)
        c.setFont("Helvetica-Bold", fs)
        w = c.stringWidth(t, "Helvetica-Bold", fs)
        mid = (a + b) / 2
        if w + 1.5 > abs(b - a):
            flip += 1
            dx = (2.0 + 3.2 * (flip % 2)) * mm + w / 2
            tx = xx - dx if left else xx + dx
            c.setLineWidth(0.25)
            c.line(xx, mid, tx + (w / 2 + 0.5 if left else -w / 2 - 0.5), mid)
            c.drawCentredString(tx, mid - fs * 0.35, t)
        else:
            c.saveState()
            c.translate(xx + (-0.9 * mm if left else 0.9 * mm + fs * 0.75), mid)
            c.rotate(90)
            c.drawCentredString(0, 0, t)
            c.restoreState()


def scale_bar(c, x, y, s, cm_len=50, step=10):
    c.setStrokeColor(black)
    c.setLineWidth(0.4)
    n = cm_len // step
    for i in range(n):
        c.setFillColor(black if i % 2 == 0 else white)
        c.rect(x + i * step * s * mm, y, step * s * mm, 1.6 * mm, stroke=1, fill=1)
    c.setFillColor(black)
    c.setFont("Helvetica", 6)
    for i in range(n + 1):
        c.drawCentredString(x + i * step * s * mm, y - 2.6 * mm, str(i * step))
    c.drawString(x + n * step * s * mm + 2 * mm, y, "cm  (barre de contrôle d'impression : %d cm = %g mm)" % (cm_len, cm_len * s))


def frame(c, page, npages, title, scale_txt):
    c.setStrokeColor(black)
    c.setLineWidth(0.8)
    c.rect(8 * mm, 8 * mm, PW - 16 * mm, PH - 16 * mm)
    # cartouche
    h = 18 * mm
    c.setLineWidth(0.6)
    c.rect(8 * mm, 8 * mm, PW - 16 * mm, h)
    c.line(110 * mm, 8 * mm, 110 * mm, 8 * mm + h)
    c.line(160 * mm, 8 * mm, 160 * mm, 8 * mm + h)
    c.setFillColor(black)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(11 * mm, 8 * mm + h - 6 * mm, "BES / ZWAQ DECO - Cuisine verte - Mur 2")
    c.setFont("Helvetica", 7.5)
    c.drawString(11 * mm, 8 * mm + h - 10.5 * mm, title)
    c.drawString(11 * mm, 8 * mm + h - 14.5 * mm, "Redessiné d'après photo du plan imprimé - cotes en cm - rouge « ? » = à confirmer")
    c.setFont("Helvetica-Bold", 9)
    c.drawString(113 * mm, 8 * mm + h - 6 * mm, "Échelle " + scale_txt)
    c.setFont("Helvetica", 7.5)
    c.drawString(113 * mm, 8 * mm + h - 10.5 * mm, "Impression : A4, taille réelle (100 %)")
    c.drawString(113 * mm, 8 * mm + h - 14.5 * mm, "Ne pas « ajuster à la page »")
    c.setFont("Helvetica-Bold", 9)
    c.drawString(163 * mm, 8 * mm + h - 6 * mm, "Page %d / %d" % (page, npages))
    c.setFont("Helvetica", 7.5)
    c.drawString(163 * mm, 8 * mm + h - 10.5 * mm, "Date : 03/12/2026")
    c.drawString(163 * mm, 8 * mm + h - 14.5 * mm, "Ensemble : 230 x 340")


NP = 4


def page1(c):
    s = 0.5  # 1:20 -> 1 cm = 0.5 mm
    ox, oy = 52 * mm, 78 * mm
    X, Y = T(ox, oy, s)
    c.setFont("Helvetica-Bold", 14)
    c.setFillColor(black)
    c.drawString(12 * mm, PH - 18 * mm, "ÉLÉVATION GÉNÉRALE - CUISINE VERTE (MUR 2)")
    c.setFont("Helvetica", 8)
    c.drawString(12 * mm, PH - 23 * mm, "Vue de face. Toutes les cotes en cm. Détails à l'échelle 1:10 en pages 2 et 3, contrôle des cotes en page 4.")
    draw_elevation(c, X, Y, s)
    # cotes bas
    chain_h(c, X, Y, [0, 24, 26, 50, 230], 0, -6, ["24", "2", "24", "180"], above=False)
    chain_h(c, X, Y, [0, 230], 0, -15, ["230"], above=False, fs=9)
    # cotes haut (largeurs des hauts)
    chain_h(c, X, Y, [0, 30, 54, 56, 80, 140, 144, 190, 192, 222, 230], 340, 6,
            ["30", "24", "2", "24", "60", None, "46", "2", "30", "8"])
    chain_h(c, X, Y, [0, 80, 140, 144, 230], 340, 17, ["80 (50 = 24+2+24)", "60", "4?", "86"], doubt=(2,))
    # cotes gauche : colonne gauche
    chain_v(c, X, Y, [0, 20, 110, 135, 136, 198, 199, 224, 225, 280, 340], 0, -6,
            ["20", "90", "25", "1", "62", "1", "25", "1", "55", "60"])
    chain_v(c, X, Y, [0, 340], 0, -24, ["340"], fs=9)
    # cotes droite : colonne droite
    chain_v(c, X, Y, [0, 20, 110, 112, 174, 176, 226, 228, 278, 280, 340], 230, 6,
            ["20", "90", "2", "62", "2", "50", "2", "50", "2", "60"], left=False)
    # légende
    lx, ly = 12 * mm, 49 * mm
    c.setFont("Helvetica-Bold", 9)
    c.setFillColor(black)
    c.drawString(lx, ly + 9 * mm, "LÉGENDE / MATÉRIAUX")
    items = [(C_FACADE, "Façades vert clair (portes hautes, bandeaux, bas gauche)"),
             (C_DARK, "Façades vert foncé (bloc bas four/plaque 180 x 90, bande 8)"),
             (C_TILES[0], "Crédence carrelage losanges vert/bleu/jaune 60 x 170"),
             (C_LV, "Lave-vaisselle (niche 62 de haut)"),
             (C_STRIP, "Montant clair entre crédence et colonne droite")]
    c.setFont("Helvetica", 7.5)
    for i, (col, t) in enumerate(items):
        yy = ly + 4 * mm - i * 3.8 * mm
        c.setFillColor(col)
        c.setStrokeColor(black)
        c.setLineWidth(0.3)
        c.rect(lx, yy - 0.5 * mm, 6 * mm, 3 * mm, stroke=1, fill=1)
        c.setFillColor(black)
        c.drawString(lx + 8 * mm, yy, t)
    c.setFont("Helvetica", 7)
    c.drawString(115 * mm, ly + 4 * mm, "H1..H12 : façades hautes gauche")
    c.drawString(115 * mm, ly - 0.2 * mm, "D1..D4 : façades hautes droite")
    c.drawString(115 * mm, ly - 4.4 * mm, "B1, B2 : façades basses gauche")
    c.drawString(115 * mm, ly - 8.6 * mm, "Jeux entre façades : 1 (gauche), 2 (droite)")
    c.drawString(115 * mm, ly - 12.8 * mm, "Pointillé bloc bas : séparation non cotée")
    scale_bar(c, 12 * mm, 30.5 * mm, s, 100, 10)
    frame(c, 1, NP, "Page 1 : élévation générale avec cotes", "1:20")


def detail_page(c, page, title, x0, x1, chains):
    s = 1.0  # 1:10
    w = (x1 - x0) * s
    ox = (PW - w * mm) / 2 - x0 * s * mm + 6 * mm
    oy = 42 * mm - 110 * s * mm + 14 * mm
    X, Y = T(ox, oy, s)
    c.setFont("Helvetica-Bold", 14)
    c.setFillColor(black)
    c.drawString(12 * mm, PH - 18 * mm, title)
    c.saveState()
    p = c.beginPath()
    p.rect(X(x0) - 0.5, Y(Y_BAS) - 0.5, X(x1) - X(x0) + 1, Y(Y_HAUT + 2) - Y(Y_BAS) + 1)
    c.clipPath(p, stroke=0, fill=0)
    draw_elevation(c, X, Y, s)
    c.restoreState()
    c.setStrokeColor(black)
    c.setDash(2, 2)
    c.setLineWidth(0.4)
    c.line(X(x0), Y(Y_BAS), X(x1), Y(Y_BAS))
    c.setDash()
    c.setFont("Helvetica-Oblique", 7)
    c.setFillColor(black)
    c.drawString(X(x0), Y(Y_BAS) - 4 * mm, "dessus du bloc bas (110 du sol)")
    chains(c, X, Y)
    scale_bar(c, 12 * mm, 31 * mm, s, 50, 10)
    frame(c, page, NP, "Page %d : détail des hauts, échelle 1:10" % page, "1:10")


def chains_left(c, X, Y):
    chain_h(c, X, Y, [0, 30, 54, 56, 80], 282, 7, ["30", "24", "2", "24"], fs=9)
    chain_h(c, X, Y, [0, 30, 80], 282, 17, ["30", "50"], fs=9)
    chain_v(c, X, Y, [110, 135, 136, 198, 199, 224, 225, 280], 0, -7,
            ["25", "1", "62", "1", "25", "1", "55"], fs=9)
    chain_v(c, X, Y, [110, 280], 0, -20, ["170"], fs=10)
    c.setFont("Helvetica", 7.5)
    c.setFillColor(C_DOUBT)
    c.drawString(X(30), Y(110) - 9 * mm, "« 50 » lu dans H9 = bloc 24 + 2 + 24 (interprétation, à confirmer).")
    c.drawString(X(30), Y(110) - 13 * mm, "Pas de jeu coté entre colonne 30 et colonne 24.")


def chains_right(c, X, Y):
    chain_h(c, X, Y, [80, 140, 144, 190, 192, 222, 230], 282, 7,
            ["60", "4?", "46", "2", "30", "8"], doubt=(1,), fs=9)
    chain_h(c, X, Y, [144, 230], 282, 18, ["86 (LV plan : 80 ?)"], doubt=(0,), fs=9)
    chain_v(c, X, Y, [110, 112, 174, 176, 226, 228, 278, 280], 230, 7,
            ["2", "62", "2", "50", "2", "50", "2"], fs=9, left=False)
    chain_v(c, X, Y, [110, 280], 80, -7, ["170"], fs=10)
    c.setFont("Helvetica", 7.5)
    c.setFillColor(C_DOUBT)
    c.drawString(X(80), Y(110) - 9 * mm, "« 110 » écrit sur le montant : illisible/non sommable. Montant 4 = 230 - 80 - 60 - 86.")
    c.drawString(X(80), Y(110) - 13 * mm, "Lave-vaisselle coté 62 x 80 sur le plan, niche disponible 86 de large.")


def page4(c):
    c.setFont("Helvetica-Bold", 14)
    c.setFillColor(black)
    c.drawString(12 * mm, PH - 18 * mm, "CONTRÔLE DES COTES (lues sur la photo)")
    rows = [
        ("Hauteur totale", "20 + 90 + 170 + 60", "340", "340", "OK"),
        ("Hauts gauche (hauteurs)", "55+1+25+1+62+1+25", "170", "170", "OK"),
        ("Colonne droite (hauteurs)", "2+50+2+50+2+62+2", "170", "170", "OK"),
        ("Crédence", "60 x 170", "170", "170", "OK"),
        ("Largeur en bas", "24 + 2 + 24 + 180", "230", "230", "OK"),
        ("Hauts gauche (largeurs)", "30 + 24 + 2 + 24", "80", "-", "OK (« 50 » = 24+2+24 ?)"),
        ("Hauts droite (largeurs)", "46 + 2 + 30 + 8", "86", "-", "OK"),
        ("Largeur en haut", "80 + 60 + 86", "226", "230", "MANQUE 4"),
        ("Cote « 110 »", "sur le montant crédence/droite", "?", "-", "A CONFIRMER"),
        ("Lave-vaisselle", "62 (h) x 80 (l)", "80", "86", "ECART 6"),
        ("Bloc bas sombre", "2 façades (poignées)", "?", "180", "SÉPARATION NON COTÉE"),
        ("Bandeau bas", "« 20 » x2", "20", "-", "OK"),
    ]
    x = [12, 58, 112, 138, 156]
    y = PH - 32 * mm
    c.setFont("Helvetica-Bold", 8.5)
    for xi, h in zip(x, ["Élément", "Détail", "Somme", "Attendu", "Résultat"]):
        c.drawString(xi * mm, y, h)
    c.setLineWidth(0.5)
    c.line(12 * mm, y - 1.8 * mm, PW - 12 * mm, y - 1.8 * mm)
    for r in rows:
        y -= 7 * mm
        bad = not r[4].startswith("OK")
        c.setFillColor(C_DOUBT if bad else black)
        c.setFont("Helvetica-Bold" if bad else "Helvetica", 8)
        for xi, t in zip(x, r):
            c.drawString(xi * mm, y, t)
        c.setStrokeColor(HexColor("#BBBBBB"))
        c.setLineWidth(0.3)
        c.line(12 * mm, y - 2.2 * mm, PW - 12 * mm, y - 2.2 * mm)
    y -= 14 * mm
    c.setFillColor(black)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(12 * mm, y, "À CONFIRMER AVANT FABRICATION")
    notes = [
        "1. Cote « 110 » sur le montant clair à droite de la crédence : peut se lire 110 ou « 1 | 10 ».",
        "   Aucune des deux lectures ne boucle les 230 : avec 80 + 60 + 86 il reste 4 cm (dessiné 4).",
        "2. Lave-vaisselle 62 x 80 : la colonne droite fait 46 + 2 + 30 + 8 = 86. Habillage de 6 à préciser.",
        "3. « 50 » dans la façade H9 (colonne 3, rangée 62) : lu comme largeur 24 + 2 + 24 = 50.",
        "4. « 2 » entre les colonnes 24 / 24 à gauche : lu comme jeu de 2 (comme en bas 24 + 2 + 24).",
        "5. Bloc bas sombre 180 x 90 : la séparation entre les deux façades n'est pas cotée (pointillé ~108/72).",
        "6. Jeu en haut de la colonne gauche sous le bandeau : non coté (0 pris ; à droite c'est 2).",
        "7. Bande sombre « 8 » à droite : nature (joue, habillage frigo ?) à préciser.",
    ]
    c.setFont("Helvetica", 8.5)
    for n in notes:
        y -= 5.2 * mm
        c.drawString(12 * mm, y, n)
    frame(c, 4, NP, "Page 4 : contrôle des sommes et cotes douteuses", "-")


def main():
    build()
    c = canvas.Canvas(OUT, pagesize=A4)
    c.setTitle("Cuisine verte - Mur 2 - plan coté")
    c.setAuthor("BES / ZWAQ DECO")
    page1(c)
    c.showPage()
    detail_page(c, 2, "DÉTAIL HAUTS GAUCHE (80 x 170) - 1:10", 0, 80, chains_left)
    c.showPage()
    detail_page(c, 3, "DÉTAIL CRÉDENCE + COLONNE DROITE (150 x 170) - 1:10", 80, 230, chains_right)
    c.showPage()
    page4(c)
    c.showPage()
    c.save()
    print(OUT)


if __name__ == "__main__":
    main()
