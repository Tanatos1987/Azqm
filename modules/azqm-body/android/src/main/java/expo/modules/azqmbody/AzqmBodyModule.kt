package expo.modules.azqmbody

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AzqmBodyModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AzqmBody")

    View(AzqmBodyView::class) {
      Events("onReady", "onFail")

      Prop("kind") { view: AzqmBodyView, value: String -> view.kind = value }
      Prop("person") { view: AzqmBodyView, value: String -> view.person = value }
      Prop("sex") { view: AzqmBodyView, value: String -> view.sex = value }
      Prop("shape") { view: AzqmBodyView, value: Float -> view.shape = value }
      Prop("playing") { view: AzqmBodyView, value: Boolean -> view.playing = value }

      OnViewDidUpdateProps { view: AzqmBodyView -> view.update() }
    }
  }
}
