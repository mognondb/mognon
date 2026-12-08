import SwiftUI
import WidgetKit

// Widgets do Juno: o app grava um resumo já formatado no grupo de apps (chave "CapacitorStorage.juno.widget")
// e os widgets só o desenham. Tocar abre o app em juno://acao/...

private let grupo = "group.br.com.cmsolucoes.juno"
private let azul = Color(red: 0.063, green: 0.137, blue: 0.227)
private let pavao = Color(red: 0.055, green: 0.486, blue: 0.525)

struct Resumo {
    var temDados = false
    var faltaN = 0
    var falta: [String] = []
    var vencerTotal = ""
    var vencerN = 0
    var atrasadas = 0
    var vencer: [(d: String, n: String, v: String)] = []

    static func ler() -> Resumo {
        var r = Resumo()
        guard let s = UserDefaults(suiteName: grupo)?.string(forKey: "CapacitorStorage.juno.widget"),
              let o = try? JSONSerialization.jsonObject(with: Data(s.utf8)) as? [String: Any] else { return r }
        r.temDados = true
        if let f = o["falta"] as? [String: Any] {
            r.faltaN = f["n"] as? Int ?? 0
            r.falta = f["itens"] as? [String] ?? []
        }
        if let v = o["vencer"] as? [String: Any] {
            r.vencerTotal = v["total"] as? String ?? ""
            r.vencerN = v["n"] as? Int ?? 0
            r.atrasadas = v["atrasadas"] as? Int ?? 0
            for i in (v["itens"] as? [[String: Any]]) ?? [] {
                r.vencer.append((i["d"] as? String ?? "", i["n"] as? String ?? "", i["v"] as? String ?? ""))
            }
        }
        return r
    }
}

struct Entrada: TimelineEntry {
    let date: Date
    let r: Resumo
}

struct Provedor: TimelineProvider {
    func placeholder(in context: Context) -> Entrada { Entrada(date: Date(), r: Resumo()) }
    func getSnapshot(in context: Context, completion: @escaping (Entrada) -> Void) {
        completion(Entrada(date: Date(), r: Resumo.ler()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entrada>) -> Void) {
        let e = Entrada(date: Date(), r: Resumo.ler())
        completion(Timeline(entries: [e], policy: .after(Date().addingTimeInterval(15 * 60))))
    }
}

private func botao(_ t: String, _ cor: Color, _ url: String) -> some View {
    Link(destination: URL(string: url)!) {
        Text(t).font(.system(size: 14, weight: .bold)).foregroundColor(.white)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(cor).clipShape(RoundedRectangle(cornerRadius: 14))
    }
}

struct AtalhosView: View {
    var body: some View {
        HStack(spacing: 8) {
            botao("− Despesa", pavao, "juno://acao/despesa")
            botao("+ Receita", pavao, "juno://acao/receita")
            botao("O que falta?", azul, "juno://acao/falta")
        }.padding(2)
    }
}

struct FaltaView: View {
    let r: Resumo
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack {
                Text("O que falta?").font(.system(size: 15, weight: .bold)).foregroundColor(azul)
                Spacer()
                if r.faltaN > 0 { Text("\(r.faltaN)").font(.system(size: 15, weight: .bold)).foregroundColor(pavao) }
            }
            if r.faltaN == 0 {
                Text(r.temDados ? "Nada faltando" : "Abra o Juno para começar").font(.system(size: 13)).foregroundColor(.secondary)
            }
            ForEach(Array(r.falta.prefix(6).enumerated()), id: \.offset) { _, t in
                Text("•  " + t).font(.system(size: 13)).foregroundColor(azul).lineLimit(1)
            }
            if r.faltaN > 6 { Text("+\(r.faltaN - 6) itens").font(.system(size: 12)).foregroundColor(.secondary) }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetURL(URL(string: "juno://acao/falta"))
    }
}

struct VencerView: View {
    let r: Resumo
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("A vencer · 7 dias").font(.system(size: 12)).foregroundColor(.secondary)
            if r.vencerN == 0 {
                Text(r.temDados ? "Nada a vencer nesta semana" : "Abra o Juno para começar").font(.system(size: 13)).foregroundColor(.secondary)
            } else {
                Text(r.vencerTotal).font(.system(size: 22, weight: .bold)).foregroundColor(azul)
                Text("\(r.vencerN) \(r.vencerN == 1 ? "conta" : "contas")" + (r.atrasadas > 0 ? " · \(r.atrasadas) atrasada\(r.atrasadas > 1 ? "s" : "")" : ""))
                    .font(.system(size: 12)).foregroundColor(.secondary)
            }
            ForEach(Array(r.vencer.prefix(4).enumerated()), id: \.offset) { _, i in
                Text("\(i.d)  \(i.n)  \(i.v)").font(.system(size: 13)).foregroundColor(azul).lineLimit(1)
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetURL(URL(string: "juno://acao/vencer"))
    }
}

private extension View {
    func fundo() -> some View {
        if #available(iOS 17.0, *) {
            return AnyView(self.containerBackground(Color(red: 0.965, green: 0.961, blue: 0.949), for: .widget))
        }
        return AnyView(self.padding(12).background(Color(red: 0.965, green: 0.961, blue: 0.949)))
    }
}

struct AtalhosWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "JunoAtalhos", provider: Provedor()) { _ in AtalhosView().fundo() }
            .configurationDisplayName("Atalhos do Juno")
            .description("Lance uma despesa ou receita e abra a lista com um toque.")
            .supportedFamilies([.systemMedium])
    }
}

struct FaltaWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "JunoFalta", provider: Provedor()) { e in FaltaView(r: e.r).fundo() }
            .configurationDisplayName("O que falta?")
            .description("O que está faltando em casa.")
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct VencerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "JunoVencer", provider: Provedor()) { e in VencerView(r: e.r).fundo() }
            .configurationDisplayName("Contas a vencer")
            .description("Contas e faturas dos próximos 7 dias.")
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}

@main
struct JunoWidgetsBundle: WidgetBundle {
    var body: some Widget {
        AtalhosWidget()
        FaltaWidget()
        VencerWidget()
    }
}
