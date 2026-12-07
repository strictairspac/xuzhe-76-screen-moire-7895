<script setup lang="ts">
import { computed, ref } from 'vue'
import { rowTime } from '../core/workspace'
import { plateLibraryStore } from '../plate-library/state'
import {
  candidateRecords,
  effectiveReading,
  frameRecords,
  frameStatus,
  statusLabel,
  statusTone,
} from '../plate-library/rules'
import { useWorkspace } from '../store'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const library = ref(plateLibraryStore.state())
const error = ref('')
const resetConfirm = ref(false)
const canOperate = computed(() => app.state.role !== 'reader')
const pending = computed(() => library.value.records.find(record => record.outcome === 'ambiguous' && !record.superseded))
const currentDecision = computed(() => {
  if (pending.value) return library.value.holdConfirmed ? '已执行：两框停备，等待明早认号' : '建议决定：两框停备，今晚不领版'
  const overLimit = library.value.records.find(record => !record.superseded && record.outcome === 'over-limit')
  return overLimit ? `超线记录已归入实物框：${overLimit.serialEnding}` : '误测已撤销，恢复上次有效读数'
})

function refresh(message = '') {
  error.value = message
  library.value = plateLibraryStore.state()
}
function hold() {
  refresh(plateLibraryStore.confirmHold())
}
function resolve(frameId: string) {
  if (!pending.value) return
  resetConfirm.value = false
  refresh(plateLibraryStore.resolve(pending.value.id, frameId))
}
function revoke(frameId: string) {
  refresh(plateLibraryStore.revoke(frameId))
}
function reset() {
  if (!resetConfirm.value) {
    resetConfirm.value = true
    return
  }
  resetConfirm.value = false
  refresh(plateLibraryStore.reset())
}
</script>

<template>
  <main>
    <SectionHead title="版库备版" hint="离线巡检单按实物版框合并；刻号未辨清前，不把模糊记录同时算作两框读数。">
      <AppButton :disabled="!canOperate || !pending || library.holdConfirmed" primary @click="hold">确认两框停备</AppButton>
    </SectionHead>

    <section class="panel decision-panel">
      <div class="decision-copy">
        <StatusPill :tone="pending ? 'warn' : 'good'">{{ currentDecision }}</StatusPill>
        <h2>今晚备版决定：停备等认号，不先领任一框</h2>
        <p>两框青版外观相同，晚到巡检单刻号末位只能看出疑似 3 或 8，且读数 0.23 mm 已超过 0.18 mm 磨损线。在实物刻号辨清前，任一框都可能对应该超线单，不能把模糊记录拆开或同时覆盖两框。</p>
      </div>
      <dl class="risk-list">
        <div><dt>停备风险</dt><dd>今晚两框停备会误期；需立即通知排产和印台顺延或启动应急交期。</dd></div>
        <div><dt>贸然领版风险</dt><dd>若领到实际超磨损线的一框，会印坏整批；损失和返工成本高于一晚停备。</dd></div>
      </dl>
    </section>

    <section v-if="pending" class="panel ambiguous-panel">
      <div>
        <h2>待认号离线巡检单：{{ pending.id }}</h2>
        <p>{{ pending.note }} 明早只按实物刻号归入一个版框，另一框不得保留这条超线读数。</p>
        <dl class="pending-metrics">
          <div><dt>磨损读数</dt><dd>{{ pending.wearReading }} mm</dd></div>
          <div><dt>磨损线</dt><dd>{{ pending.wearLimit }} mm</dd></div>
          <div><dt>候选实物框</dt><dd>末位 3、末位 8</dd></div>
          <div><dt>送达时间</dt><dd>{{ rowTime(pending.measuredAt) }}</dd></div>
        </dl>
      </div>
      <div class="resolve-actions">
        <h3>明早辨清刻号后归单</h3>
        <AppButton :disabled="!canOperate" @click="resolve('CYAN-3')">认清为末位 3，归入 3 框</AppButton>
        <AppButton :disabled="!canOperate" @click="resolve('CYAN-8')">认清为末位 8，归入 8 框</AppButton>
      </div>
    </section>

    <div class="frame-grid">
      <article v-for="frame in library.frames" :key="frame.id" class="panel frame-card">
        <header class="frame-head">
          <div>
            <h2>{{ frame.name }}</h2>
            <p>{{ frame.appearance }}</p>
          </div>
          <StatusPill :tone="statusTone(frameStatus(library, frame.id))">{{ statusLabel(frameStatus(library, frame.id)) }}</StatusPill>
        </header>

        <dl class="frame-metrics">
          <div><dt>上一次有效读数</dt><dd>{{ frame.previousValidReading }} mm</dd></div>
          <div><dt>当前合并读数</dt><dd>{{ effectiveReading(library, frame.id) }} mm</dd></div>
        </dl>

        <section v-if="candidateRecords(library, frame.id).length" class="candidate-box">
          <h3>待认号候选</h3>
          <p>模糊超线单暂挂本框，不更新合格读数，也禁止领版。</p>
        </section>

        <section class="record-stack">
          <h3>按实物框合并的巡检单</h3>
          <ul>
            <li v-for="record in frameRecords(library, frame.id)" :key="record.id" :class="{ superseded: record.superseded }">
              <strong>{{ record.id }} · {{ record.wearReading }} mm</strong>
              <small>{{ rowTime(record.measuredAt) }} · {{ record.superseded ? '已撤销' : record.outcome === 'pass' ? '合格' : '超线' }}</small>
              <p>{{ record.note }}</p>
            </li>
          </ul>
        </section>

        <AppButton
          v-if="frameStatus(library, frame.id) === 'over-limit'"
          :disabled="!canOperate"
          @click="revoke(frame.id)"
        >撤销误测并恢复 {{ frame.previousValidReading }} mm</AppButton>
      </article>
    </div>

    <section class="panel">
      <div class="actions">
        <h2>处置留痕</h2>
        <AppButton :disabled="!canOperate" @click="reset">{{ resetConfirm ? '确认恢复演练初始状态' : '重置演练数据' }}</AppButton>
      </div>
      <p v-if="!library.events.length">尚未执行留痕操作；当前页面已给出停备建议。</p>
      <ul class="event-list">
        <li v-for="event in library.events" :key="event.type + event.at">
          <strong>{{ event.type === 'hold-confirmed' ? '确认停备' : event.type === 'ambiguous-resolved' ? '刻号认明并归单' : event.type === 'over-limit-revoked' ? '撤销误测' : '重置演练' }}</strong>
          <small>{{ rowTime(event.at) }}</small>
        </li>
      </ul>
      <p v-if="error" class="feedback" role="alert">{{ error }}</p>
      <p v-if="!canOperate" class="muted">访客仅可查看；请切换到录入员或复核员执行操作。</p>
    </section>
  </main>
</template>
