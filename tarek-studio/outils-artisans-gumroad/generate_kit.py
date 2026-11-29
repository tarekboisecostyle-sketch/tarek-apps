"""Génère les 4 classeurs du Kit Artisan : Starter/Premium x thèmes Sawdust/Blueprint.
Usage : python -I generate_kit.py   (écrit dans a_valider/). Aucune donnée client : modèles génériques."""
import os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from prompts_data import P, STARTER_IDX

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "a_valider")
os.makedirs(OUT, exist_ok=True)

THEMES = {
    "Sawdust": dict(main="7A4E2D", soft="F3E6D0", accent="C98B3D", text="FFFFFF"),
    "Blueprint": dict(main="1F4E79", soft="DCE9F5", accent="2E86C1", text="FFFFFF"),
}
thin = Side(style="thin", color="BBBBBB")
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)


class Style:
    def __init__(self, t):
        self.t = t
        self.head_fill = PatternFill("solid", fgColor=t["main"])
        self.soft_fill = PatternFill("solid", fgColor=t["soft"])
        self.acc_fill = PatternFill("solid", fgColor=t["accent"])
        self.input_fill = PatternFill("solid", fgColor="FFFBE6")

    def title(self, ws, text, span="A1:F1"):
        ws.merge_cells(span)
        c = ws[span.split(":")[0]]
        c.value = text
        c.font = Font(size=16, bold=True, color=self.t["text"])
        c.fill = self.head_fill
        c.alignment = Alignment(horizontal="left", vertical="center", indent=1)
        ws.row_dimensions[1].height = 30

    def header_row(self, ws, row, labels, col=1):
        for i, lab in enumerate(labels):
            c = ws.cell(row=row, column=col + i, value=lab)
            c.font = Font(bold=True, color=self.t["text"])
            c.fill = self.head_fill
            c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            c.border = BORDER

    def inp(self, c):
        c.fill = self.input_fill
        c.border = BORDER

    def label(self, c):
        c.font = Font(bold=True)
        c.fill = self.soft_fill
        c.border = BORDER


def widths(ws, ws_widths):
    for k, v in ws_widths.items():
        ws.column_dimensions[k].width = v


def sheet_prompts(wb, st, items, name="Prompts IA"):
    ws = wb.create_sheet(name)
    st.title(ws, "Prompts IA pour artisans : copier, remplacer les [crochets], coller dans ChatGPT / Claude / Gemini", "A1:D1")
    st.header_row(ws, 3, ["N°", "Catégorie", "Titre", "Prompt (à copier)"])
    for n, p in enumerate(items, 1):
        idx = P.index(p)
        cat = ["Annonces et réseaux", "Devis et clients", "Relances et avis", "Chantier et planning", "Achats et fournisseurs", "Visibilité locale"][idx // 10]
        r = 3 + n
        for col, val in enumerate([n, cat, p[0], p[1]], 1):
            c = ws.cell(row=r, column=col, value=val)
            c.border = BORDER
            c.alignment = Alignment(wrap_text=True, vertical="top")
        ws.cell(row=r, column=2).fill = st.soft_fill
    widths(ws, {"A": 6, "B": 24, "C": 30, "D": 95})
    ws.freeze_panes = "A4"
    return ws


def sheet_devis(wb, st, lines, premium):
    ws = wb.create_sheet("Devis")
    st.title(ws, "DEVIS", "A1:F1")
    meta = [("Entreprise", ""), ("Client", ""), ("Date", ""), ("Validité (jours)", 30), ("TVA (%)", 20), ("Devise", "MAD")]
    for i, (k, v) in enumerate(meta):
        r = 3 + i
        ws.cell(row=r, column=1, value=k); st.label(ws.cell(row=r, column=1))
        c = ws.cell(row=r, column=2, value=v); st.inp(c)
    if premium:
        for j, (k, v) in enumerate([("Remise (%)", 0), ("Acompte (%)", 30)]):
            r = 3 + j
            ws.cell(row=r, column=4, value=k); st.label(ws.cell(row=r, column=4))
            c = ws.cell(row=r, column=5, value=v); st.inp(c)
    h = 10
    st.header_row(ws, h, ["Désignation", "Qté", "Unité", "Prix unitaire HT", "Total HT", "Notes"])
    first, last = h + 1, h + lines
    for r in range(first, last + 1):
        for col in range(1, 7):
            c = ws.cell(row=r, column=col)
            c.border = BORDER
            if col in (1, 2, 3, 4, 6):
                st.inp(c)
        ws.cell(row=r, column=5, value=f'=IF(OR(B{r}="",D{r}=""),"",B{r}*D{r})')
        ws.cell(row=r, column=4).number_format = "#,##0.00"
        ws.cell(row=r, column=5).number_format = "#,##0.00"
    ws.cell(row=first, column=1, value="(exemple) Fabrication et pose d'une étagère murale")
    ws.cell(row=first, column=2, value=1); ws.cell(row=first, column=3, value="u"); ws.cell(row=first, column=4, value=450)
    t = last + 2
    labels = [("Total HT", f"=SUM(E{first}:E{last})")]
    if premium:
        labels += [("Remise", f"=-E{t}*E3/100"), ("Total HT après remise", f"=E{t}+E{t+1}"),
                   ("TVA", f"=E{t+2}*B7/100"), ("Total TTC", f"=E{t+2}+E{t+3}"),
                   ("Acompte à la commande", f"=E{t+4}*E4/100"), ("Reste à payer", f"=E{t+4}-E{t+5}")]
    else:
        labels += [("TVA", f"=E{t}*B7/100"), ("Total TTC", f"=E{t}+E{t+1}")]
    for i, (k, f) in enumerate(labels):
        r = t + i
        ws.cell(row=r, column=4, value=k); st.label(ws.cell(row=r, column=4))
        c = ws.cell(row=r, column=5, value=f); c.number_format = "#,##0.00"; c.border = BORDER
        c.font = Font(bold=True)
    widths(ws, {"A": 46, "B": 10, "C": 10, "D": 20, "E": 16, "F": 28})
    ws.cell(row=t + len(labels) + 1, column=1,
            value="Conditions : acompte à la commande, solde à la livraison. Devis valable pendant la durée indiquée.")
    ws.freeze_panes = f"A{h+1}"
    return ws


def sheet_chantier_simple(wb, st):
    ws = wb.create_sheet("Chantier")
    st.title(ws, "SUIVI DE CHANTIER", "A1:E1")
    for i, k in enumerate(["Chantier", "Client", "Début", "Fin prévue", "Budget"]):
        r = 3 + i
        ws.cell(row=r, column=1, value=k); st.label(ws.cell(row=r, column=1))
        st.inp(ws.cell(row=r, column=2))
    ws["B7"].number_format = "#,##0.00"
    st.header_row(ws, 10, ["Tâche", "Statut", "Date", "Coût", "Remarque"])
    dv = DataValidation(type="list", formula1='"À faire,En cours,Terminé"', allow_blank=True)
    ws.add_data_validation(dv)
    for r in range(11, 31):
        for col in range(1, 6):
            st.inp(ws.cell(row=r, column=col))
        dv.add(ws.cell(row=r, column=2))
        ws.cell(row=r, column=4).number_format = "#,##0.00"
    ws["A11"], ws["B11"], ws["D11"] = "(exemple) Prise de mesures", "Terminé", 0
    ws["G10"], ws["G11"], ws["G12"], ws["G13"] = "Résumé", "Coût total", "Reste du budget", "Tâches terminées"
    for a in ("G10", "G11", "G12", "G13"):
        st.label(ws[a])
    ws["H11"], ws["H12"] = "=SUM(D11:D30)", '=IF(B7="","",B7-H11)'
    ws["H13"] = '=IF(COUNTA(A11:A30)=0,"",COUNTIF(B11:B30,"Terminé")/COUNTA(A11:A30))'
    ws["H11"].number_format = ws["H12"].number_format = "#,##0.00"
    ws["H13"].number_format = "0%"
    widths(ws, {"A": 36, "B": 16, "C": 14, "D": 14, "E": 30, "G": 22, "H": 16})
    return ws


def sheet_chantiers(wb, st):
    ws = wb.create_sheet("Chantiers")
    st.title(ws, "CHANTIERS EN COURS", "A1:J1")
    st.header_row(ws, 3, ["Chantier", "Client", "Début", "Fin prévue", "Budget", "Dépensé", "Reste", "Avancement", "Statut", "Alerte"])
    dv = DataValidation(type="list", formula1='"Devis,À planifier,En cours,Terminé,Facturé"', allow_blank=True)
    ws.add_data_validation(dv)
    for r in range(4, 44):
        for col in range(1, 10):
            c = ws.cell(row=r, column=col)
            if col not in (7, 10):
                st.inp(c)
            else:
                c.border = BORDER
        dv.add(ws.cell(row=r, column=9))
        ws.cell(row=r, column=7, value=f'=IF(E{r}="","",E{r}-F{r})')
        ws.cell(row=r, column=10, value=f'=IF(E{r}="","",IF(F{r}>E{r},"Budget dépassé",IF(AND(I{r}="En cours",D{r}<>"",D{r}<TODAY()),"Retard","")))')
        for col in (5, 6, 7):
            ws.cell(row=r, column=col).number_format = "#,##0.00"
        ws.cell(row=r, column=8).number_format = "0%"
    ws["A4"], ws["B4"], ws["E4"], ws["F4"], ws["H4"], ws["I4"] = "(exemple) Cuisine sur mesure", "Client A", 12000, 4500, 0.4, "En cours"
    red = PatternFill("solid", bgColor="F8CBAD", fgColor="F8CBAD")
    ws.conditional_formatting.add("J4:J43", FormulaRule(formula=['LEN(J4)>0'], fill=red))
    widths(ws, {"A": 32, "B": 20, "C": 13, "D": 13, "E": 14, "F": 14, "G": 14, "H": 13, "I": 14, "J": 16})
    ws.freeze_panes = "A4"


def sheet_stock(wb, st):
    ws = wb.create_sheet("Stock")
    st.title(ws, "STOCK DE MATÉRIAUX", "A1:H1")
    st.header_row(ws, 3, ["Article", "Unité", "En stock", "Seuil d'alerte", "Prix unitaire", "Valeur", "Fournisseur", "Alerte"])
    for r in range(4, 104):
        for col in range(1, 8):
            c = ws.cell(row=r, column=col)
            if col != 6:
                st.inp(c)
            else:
                c.border = BORDER
        ws.cell(row=r, column=6, value=f'=IF(OR(C{r}="",E{r}=""),"",C{r}*E{r})')
        ws.cell(row=r, column=8, value=f'=IF(OR(C{r}="",D{r}=""),"",IF(C{r}<=D{r},"À COMMANDER",""))')
        ws.cell(row=r, column=6).number_format = "#,##0.00"
        ws.cell(row=r, column=5).number_format = "#,##0.00"
    ws["A4"], ws["B4"], ws["C4"], ws["D4"], ws["E4"] = "(exemple) Panneau MDF 18 mm", "plaque", 6, 8, 280
    red = PatternFill("solid", bgColor="F8CBAD", fgColor="F8CBAD")
    ws.conditional_formatting.add("A4:H103", FormulaRule(formula=['$H4="À COMMANDER"'], fill=red))
    widths(ws, {"A": 34, "B": 11, "C": 11, "D": 14, "E": 14, "F": 14, "G": 24, "H": 16})
    ws.freeze_panes = "A4"


def sheet_dashboard(wb, st):
    ws = wb.create_sheet("Tableau de bord")
    st.title(ws, "TABLEAU DE BORD", "A1:D1")
    rows = [
        ("Chantiers en cours", '=COUNTIF(Chantiers!I4:I43,"En cours")'),
        ("Chantiers à planifier / devis", '=COUNTIF(Chantiers!I4:I43,"À planifier")+COUNTIF(Chantiers!I4:I43,"Devis")'),
        ("Budget total (en cours)", '=SUMIF(Chantiers!I4:I43,"En cours",Chantiers!E4:E43)'),
        ("Dépensé (en cours)", '=SUMIF(Chantiers!I4:I43,"En cours",Chantiers!F4:F43)'),
        ("Reste à dépenser (en cours)", '=SUMIF(Chantiers!I4:I43,"En cours",Chantiers!G4:G43)'),
        ("Chantiers avec alerte", '=COUNTIF(Chantiers!J4:J43,"?*")'),
        ("Articles à commander", '=COUNTIF(Stock!H4:H103,"À COMMANDER")'),
        ("Valeur du stock", '=SUM(Stock!F4:F103)'),
    ]
    for i, (k, f) in enumerate(rows):
        r = 3 + i
        ws.cell(row=r, column=1, value=k); st.label(ws.cell(row=r, column=1))
        c = ws.cell(row=r, column=2, value=f); c.border = BORDER; c.font = Font(bold=True, size=13)
        c.number_format = "#,##0.00" if i in (2, 3, 4, 7) else "0"
    widths(ws, {"A": 38, "B": 20})


def sheet_guide(wb, st, name):
    ws = wb.active
    ws.title = "Guide"
    st.title(ws, f"Kit Artisan — {name} : comment l'utiliser", "A1:B1")
    txt = [
        "1. Les cases jaunes sont à remplir ; les cases blanches se calculent toutes seules (ne pas les écraser).",
        "2. Devis : remplissez l'entreprise, le client, la TVA et la devise, puis les lignes. Les totaux se calculent.",
        "3. Chantiers : une ligne par chantier. La colonne Alerte signale un budget dépassé ou un retard.",
        "4. Stock : renseignez le stock et le seuil. L'article passe en rouge « À COMMANDER » sous le seuil.",
        "5. Tableau de bord : résumé automatique des chantiers et du stock.",
        "6. Prompts IA : copiez un prompt, remplacez les [crochets], collez-le dans votre assistant IA.",
        "7. Les lignes « (exemple) » sont à effacer ou à remplacer par vos données.",
        "8. Ce fichier ne remplace pas un logiciel de comptabilité ni un conseil juridique : vérifiez TVA et mentions légales de votre pays.",
        "Compatible Excel et Google Sheets (importer le fichier). Version 1.0.",
    ]
    for i, t in enumerate(txt):
        c = ws.cell(row=3 + i, column=1, value=t); c.alignment = Alignment(wrap_text=True, vertical="top")
    ws.column_dimensions["A"].width = 120


def build(theme, premium):
    st = Style(THEMES[theme])
    wb = Workbook()
    if premium:
        sheet_guide(wb, st, "Premium")
        sheet_devis(wb, st, 25, True)
        sheet_chantiers(wb, st)
        sheet_stock(wb, st)
        sheet_dashboard(wb, st)
        sheet_prompts(wb, st, P)
        name = f"KitArtisan_Premium_{theme}.xlsx"
    else:
        sheet_guide(wb, st, "Starter (gratuit)")
        sheet_devis(wb, st, 10, False)
        sheet_chantier_simple(wb, st)
        sheet_prompts(wb, st, [P[i] for i in STARTER_IDX])
        name = f"KitArtisan_Starter_{theme}.xlsx"
    for ws in wb.worksheets:
        ws.sheet_properties.tabColor = st.t["accent"]
    wb.save(os.path.join(OUT, name))
    return name


if __name__ == "__main__":
    for th in THEMES:
        for prem in (False, True):
            print(build(th, prem))
