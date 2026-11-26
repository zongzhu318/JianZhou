import { useLayoutEffect, useRef } from 'react'
import { init, use } from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])
export function KnowledgeChart({
  rows,
  node,
  choose,
}: {
  rows: ReadonlyArray<readonly [string, number]>
  node: number
  choose: (n: number) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const chart = init(host.current!, undefined, { renderer: 'canvas' })
    chart.setOption({
      animation: false,
      grid: { left: 45, right: 22, top: 18, bottom: 36 },
      tooltip: { trigger: 'item' },
      xAxis: { type: 'category', data: rows.map((r) => r[0]) },
      yAxis: { type: 'value' },
      series: [
        {
          type: 'bar',
          barMaxWidth: 46,
          data: rows.map(([name, value], i) => ({
            name,
            value,
            itemStyle: { color: i === node ? '#29795b' : '#9ec9ae' },
          })),
        },
      ],
    })
    chart.on('click', (v) => choose(v.dataIndex))
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(host.current!)
    return () => {
      observer.disconnect()
      chart.dispose()
    }
  }, [rows, node, choose])
  return (
    <div
      ref={host}
      style={{ height: 190, width: '100%' }}
      role="img"
      aria-label={rows.map(([k, v]) => k + ' ' + v).join('，')}
    />
  )
}
