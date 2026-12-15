"""Kenttälomakkeen tyylit Kirjurin pohjalle: jokainen sääntö rajataan .kl-elementtiin."""
import re, sys
def split_top(css):
    out, i, n = [], 0, len(css)
    while i < n:
        j = css.find("{", i)
        if j < 0: break
        sel = css[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            if css[k] == "{": depth += 1
            elif css[k] == "}": depth -= 1
            k += 1
        out.append((sel, css[j+1:k-1])); i = k
    return out
def pre(sel):
    res = []
    for s in sel.split(","):
        s = s.strip()
        if not s: continue
        if s in (":root", "html", "body", "html,body", "*"):
            res.append(".kl" if s != "*" else ".kl, .kl *"); continue
        s2 = re.sub(r"^(html|body)\s+", "", s)
        res.append(".kl " + s2)
    return ", ".join(res)
def scope(css):
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    out = []
    for sel, body in split_top(css):
        if sel.startswith("@media") or sel.startswith("@supports"):
            out.append(sel + "{" + scope(body) + "}")
        elif sel.startswith("@"):
            out.append(sel + "{" + body + "}")
        else:
            out.append(pre(sel) + "{" + body.strip() + "}")
    return "\n".join(out)
src = "".join(open(f).read() for f in sys.argv[1:])
print(scope(src))
