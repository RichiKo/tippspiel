---
status: Living
updated_at: "2026-12-13"
---

# Domain Context — password-reset

## Glossary

- Reset-Anfrage — die gespeicherte Bitte eines Accounts um einen Passwort-Reset, ausgelöst über das Formular „Passwort vergessen?“. NOT Reset-Link (die Anfrage berechtigt zu nichts, sie erlaubt dem Admin nur, einen Link zu erzeugen).
- Offene Reset-Anfrage — eine Reset-Anfrage, die weder verworfen noch erledigt ist und deren letzte Anfrage höchstens 7 Tage zurückliegt oder die einen noch gültigen Reset-Link hat. NOT Linkfähige Reset-Anfrage (eine offene Anfrage kann über ihren gültigen Link länger als 7 Tage offen sein, einen neuen Link bekommt sie dann nicht).
- Linkfähige Reset-Anfrage — eine offene Reset-Anfrage, deren letzte Anfrage höchstens 7 Tage zurückliegt; nur für sie kann der Admin einen Reset-Link erzeugen. NOT Offene Reset-Anfrage (die schließt auch Anfragen ein, die nur noch über einen gültigen Link offen sind).
- Reset-Link — eine vom Admin erzeugte, einmal nutzbare und 6 Stunden gültige Adresse, über die ein Account ein neues Passwort setzt. NOT Reset-Anfrage (der Link ist der eigentliche Zugang, die Anfrage nur dessen Voraussetzung).

## Invariants

- Ein Account hat höchstens eine offene Reset-Anfrage.
- Ein Account hat höchstens einen gültigen Reset-Link; ein neu erzeugter Link entwertet den vorherigen.
- Ein Reset-Link kann nur für einen Account mit linkfähiger Reset-Anfrage erzeugt werden.
