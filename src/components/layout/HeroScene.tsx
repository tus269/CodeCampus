import { useT } from '../../i18n'
import { go } from '../../utils/router'
import { Badge, HighlightedCode, VerdictBadge } from '../common'

const SAMPLE_HERO_CODE = `class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        # Classic O(n) single-pass hash table lookup
        seen = {}
        for idx, value in enumerate(nums):
            complement = target - value
            if complement in seen:
                return [seen[complement], idx]
            seen[value] = idx
        return []`

export function HeroScene() {
  const { t } = useT()

  return (
    <div className="hero-showcase-frame" aria-label={t('common.heroSceneAria')}>
      <div className="showcase-topbar">
        <div className="showcase-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <span className="showcase-file-title">OJ-002 · Two Sum — Python 3.12</span>
        <Badge difficulty="Easy" />
      </div>

      <div className="showcase-code-preview">
        <pre className="editor-highlight">
          <HighlightedCode code={SAMPLE_HERO_CODE} />
        </pre>
      </div>

      <div className="showcase-verdict-strip">
        <div className="showcase-verdict-row">
          <VerdictBadge verdict="Accepted" />
          <span className="mono-meta">{t('common.heroSceneRuntime')}</span>
          <span className="mono-meta">{t('common.heroSceneMemory')}</span>
        </div>
        <div className="showcase-verdict-sub">
          <VerdictBadge verdict="Wrong Answer" />
          <VerdictBadge verdict="Time Limit Exceeded" />
          <button
            type="button"
            className="link-inline"
            onClick={() => go('/problems/two-sum')}
          >
            {t('common.heroSceneOpen')}
          </button>
        </div>
      </div>
    </div>
  )
}
