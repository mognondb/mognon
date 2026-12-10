  /* ---------- Aparência (claro, escuro, automático) ---------- */
  ACT.modo = (b, d) => {
    db.prefs.theme.modo = d.v;
    applyTheme();
    save();
    customSheet('cores');
  };

