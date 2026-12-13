import WidgetKit
import SwiftUI

// Спайк этапа 0: виджет показывает текст, который записало приложение в общий контейнер App Group.
// Внизу — диагностика: какая группа сработала. Это главный вопрос спайка (переподпись AltStore).

struct SpikeEntry: TimelineEntry {
  let date: Date
  let text: String
  let info: String
}

enum Shared {
  static let key = "spike.text"

  /// Кандидаты имён App Group: из своего Info.plist, из Info.plist приложения-хозяина (туда AltStore пишет ALTAppGroups).
  static func groups() -> [String] {
    var out: [String] = []
    let own = Bundle.main
    let hostURL = own.bundleURL.deletingLastPathComponent().deletingLastPathComponent()
    let host = Bundle(url: hostURL)
    for b in [own, host].compactMap({ $0 }) {
      if let alt = b.object(forInfoDictionaryKey: "ALTAppGroups") as? [String] { out += alt }
      if let g = b.object(forInfoDictionaryKey: "LSTAppGroup") as? String { out.append(g) }
    }
    var seen = Set<String>()
    return out.filter { seen.insert($0).inserted }
  }

  static func read() -> (String, String) {
    var tried: [String] = []
    for g in groups() {
      let ok = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: g) != nil
      tried.append((ok ? "✓ " : "✗ ") + g)
      if ok, let d = UserDefaults(suiteName: g), let v = d.string(forKey: key) {
        return (v, "✓ " + g)
      }
    }
    return ("Пока пусто — нажмите «Отправить в виджет» в приложении", tried.isEmpty ? "групп не найдено" : tried.joined(separator: "\n"))
  }
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> SpikeEntry {
    SpikeEntry(date: .now, text: "К Новому году", info: "")
  }
  func getSnapshot(in context: Context, completion: @escaping (SpikeEntry) -> Void) {
    completion(entry())
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<SpikeEntry>) -> Void) {
    completion(Timeline(entries: [entry()], policy: .never))
  }
  private func entry() -> SpikeEntry {
    let (t, i) = Shared.read()
    return SpikeEntry(date: .now, text: t, info: i)
  }
}

struct SpikeView: View {
  var entry: SpikeEntry
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text("Scriptorium")
        .font(.system(size: 15, weight: .semibold, design: .serif).italic())
        .foregroundColor(Color(red: 0.35, green: 0.25, blue: 0.19))
      Text(entry.text)
        .font(.system(size: 14, design: .serif))
        .foregroundColor(Color(red: 0.17, green: 0.14, blue: 0.2))
        .lineLimit(4)
      Spacer(minLength: 0)
      Text(entry.info)
        .font(.system(size: 8, design: .monospaced))
        .foregroundColor(.secondary)
        .lineLimit(3)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .containerBackground(Color(red: 0.984, green: 0.941, blue: 0.812), for: .widget)
  }
}

struct ScriptoriumSpikeWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "ScriptoriumSpike", provider: Provider()) { entry in
      SpikeView(entry: entry)
    }
    .configurationDisplayName("Scriptorium — проверка")
    .description("Текст, записанный приложением")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}

@main
struct ScriptoriumWidgets: WidgetBundle {
  var body: some Widget {
    ScriptoriumSpikeWidget()
  }
}
