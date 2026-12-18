// Bilingual research narrative. Charts are drawn only once the reader nears them.
(() => {
  'use strict';
  const {
    $,
    t,
    gate,
    icon,
    colors,
    legend,
    course,
    graph,
    chart,
    clearances,
    distribution,
    seq,
    rect,
    line,
    circle,
    inside,
    range,
  } = Q;
  const { blue, cobalt, gray, white, green, warm } = colors;
  const sections = ['methodology', 'experiments', 'failure'];
  const active = new Set();
  let initialized = false;
  function loadStudy() {
    const script = document.createElement('script');
    script.src = 'data/study.js';
    script.onload = () => {
      if (!window.LAP || !window.STUDY) {
        unavailable();
        return;
      }
      initialized = true;
      prepare();
      refresh();
    };
    script.onerror = unavailable;
    document.head.append(script);
  }
  function unavailable() {
    for (const section of sections) {
      const e = $(section).querySelector('.graphic');
      e.textContent = t(
        'Chart data unavailable. Reload or read the technical brief.',
        '图表数据不可用，请重新加载或阅读技术简报。',
      );
    }
  }
  // The layer order also controls the line drawing order in top views.
  const selectedName = () => t('Selected flight', '选定飞行');
  const xy = (points) => points.map((p) => p.slice(1, 3));
  const altitude = (points) => points.map((p) => [p[0], p[3]]);
  const horizontal = (points) => points.map(([sec, x, y]) => [sec, Math.max(Math.abs(x), Math.abs(y))]);

  const zLabel = () => t('Altitude (m)', '高度 (m)');
  let selected, route, stages;
  function prepare() {
    selected = LAP.xyz.map(([x, y, z], i) => [i / 100, x, y, z]);
    route = LAP.xyz.map((p) => p.slice(0, 2));
    stages = { ...STUDY.runs, flight: { ...STUDY.selected, series: selected } };
    initTerminal();
  }
  const methodCopy = () => [
    [
      t('Course representation', '赛道建模'),
      t(
        'The five openings and five panels share a small space. I mapped them on a 0.05 m grid and expanded the panels by 0.20 m to keep the planned route clear.',
        '五道门和五块障碍板分布在狭小空间内。我建立了间距 0.05 m 的栅格地图，将障碍板向外膨胀 0.20 m，为规划路线预留间隙。',
      ),
      t(
        'The grid has 141 columns and 81 rows. I used a circular mask with a four-cell radius and blocked the gate lines during searches between crossings. The fifth panel runs along y. The others run along x.',
        '地图有 141 列、81 行。我用半径为四个栅格的圆形掩膜膨胀障碍物，在搜索连接段时封锁各门所在的线段。第 5 块板沿 y 轴，其余四块沿 x 轴。',
      ),
    ],
    [
      t('Path search', '路径搜索'),
      t(
        'Rings 2 and 3 share the same y coordinate. A direct link would run along their openings. I tested six crossing directions per gate and used dynamic programming to select a consistent sequence.',
        '圆环 2 和 3 的 y 坐标相同，直接连线会沿门面掠过。我为每道门生成六种穿越方向，并用动态规划选出衔接一致的组合。',
      ),
      t(
        'Each candidate extends 0.20 m to either side of the plane. Octile distances bound link costs from below. Eight-neighbour A* checks only links on the leading route and caches the costs. The search stops once every link on the lowest-cost grid candidate has been checked.',
        '每条候选线段沿门面法向向两侧各延伸 0.20 m。用八方向距离估算代价下界，八邻域 A* 仅检查当前代价最低的候选栅格路线中的连接段并缓存代价，直到该路线的全部连接段均已核验。',
      ),
    ],
    [
      t('Trajectory smoothing', '轨迹平滑'),
      t(
        'The grid path changed direction abruptly. I fitted a cubic B-spline while fixing each gate centre and crossing tangent. Horizontal length fell from 13.5347 m to 13.1700 m.',
        '栅格路径的方向突变较多。我拟合了三次 B 样条，并固定各门的中心点和穿越切向。水平路径由 13.5347 m 缩短到 13.1700 m。',
      ),
      t(
        'I penalised third differences of the control points, adjusted the guide near panels and gate edges, and sampled each span 16 times to check clearance and single crossings.',
        '我对控制点的三阶差分施加惩罚，在障碍板和门框附近调整引导点，每个样条区间采样 16 次，检查间隙并确认每道门只穿越一次。',
      ),
    ],
    [
      t('Motion planning', '运动规划'),
      t(
        'Tight turns need lower speeds. I limited nominal horizontal speed to 2 m/s and lateral and tangential acceleration to 2 m/s² each. The initial reference lasts 11.8739 s.',
        '急弯需要减速。我将标称水平速度限制在 2 m/s，切向和横向加速度分别限制在 2 m/s²。初始参考轨迹时长为 11.8739 s。',
      ),
      t(
        'Curvature sets a local speed cap. Forward and backward passes enforce acceleration and braking limits. One-second quintic ramps connect the ground to a cruise altitude of 0.50 m. These limits apply to the initial plan.',
        '曲率决定局部速度上限。前向和后向扫描分别约束加速与制动过程。起降采用各一秒的五次多项式过渡，巡航高度为 0.50 m。这些限制用于初始规划。',
      ),
    ],
    [
      t('Control and optimisation', '控制与优化'),
      t(
        'Gain tuning alone left a braking problem. I estimated the response to paired command pulses, then used tracking errors to refine each subsequent command.',
        '只调增益仍无法稳定制动。我通过成对的指令脉冲估计系统响应，再用每次仿真的跟踪误差修正下一次指令。',
      ),
      t(
        'I adjusted leg timings and solved a weighted least-squares update with penalties on acceleration and jerk changes. Starting from a 7.16 s run, I fixed commands through 4.14 s and refined the remaining turn, descent and braking.',
        '我调整了各段用时，以加权最小二乘法更新指令，并惩罚加速度和加加速度的变化。从 7.16 秒的飞行出发，保持前 4.14 秒的指令不变，优化后续转弯、下降与制动。',
      ),
    ],
    [
      t('Experimental validation', '实验核验'),
      t(
        'A clean crossing can hide a close turn. I checked the entire 3D path against every frame and panel. The tightest bound was 38.16 mm at Ring 3, before the crossing.',
        '顺利穿门并不能排除转弯时擦碰。我沿完整三维轨迹检查所有门框和障碍板。最小间隙下界出现在穿越圆环 3 之前，为 38.16 mm。',
      ),
      t(
        'I interpolated each change of side at the gate plane and tested the opening in x and z. I bisected segments until distance bounds differed by at most 0.01 mm, then checked return, continuous occupancy and the final five seconds of motion.',
        '检测门面两侧的符号变化，插值计算交点，再检查 x 与 z 是否位于门内。对轨迹段二分细化，使距离上下界之差不超过 0.01 mm，随后检查返航、持续停留和最后五秒的运动。',
      ),
    ],
  ];
  let step = 0,
    layers = [true, true, true];
  function steps(focus = false) {
    const data = methodCopy();
    $('steps').innerHTML = data
      .map(
        ([name, body, detail], i) => `
      <article><h3><button id="step-${i}" aria-controls="body-${i}" aria-expanded="${step === i}">
      <span>0${i + 1}</span>${name}<i>${icon(step === i ? 'minus' : 'plus')}</i></button></h3>
      <div class="step-body" id="body-${i}" ${step === i ? '' : 'hidden'}><p>${body}</p>
      <details><summary>${t('Technical detail', '技术细节')}</summary><p>${detail}</p></details></div></article>`,
      )
      .join('');
    data.forEach(
      (_, i) =>
        ($('step-' + i).onclick = () => {
          if (step === i) {
            const body = $('body-' + i),
              button = $('step-' + i);
            body.hidden = !body.hidden;
            button.setAttribute('aria-expanded', !body.hidden);
            button.querySelector('i').innerHTML = icon(body.hidden ? 'plus' : 'minus');
            return;
          }
          step = i;
          layers = i === 0 ? [true, false, false] : i === 1 ? [true, false, false] : [true, true, true];
          steps(true);
          methodPlot();
        }),
    );
    if (focus) $('step-' + step).focus({ preventScroll: true });
    const opts = $('method-options');
    if (step < 3) {
      opts.innerHTML = [t('Grid path', '栅格路径'), t('Smoothed reference', '平滑参考轨迹'), selectedName()]
        .map(
          (n, i) =>
            `<label><input type="checkbox" ${layers[i] ? 'checked' : ''}>${legend(n, [gray, white, blue][i], i < 2)}</label>`,
        )
        .join('');
      [...opts.children].forEach(
        (item, i) =>
          (item.firstChild.onchange = (e) => {
            layers[i] = e.target.checked;
            methodPlot();
          }),
      );
    } else if (step === 3)
      opts.innerHTML =
        legend(t('Planned horizontal speed', '规划水平速度'), blue) +
        legend(t('2 m/s cap', '2 m/s 上限'), white, true);
    else if (step === 4)
      opts.innerHTML =
        legend(t('7.16 s seed', '7.16 s 初始方案'), gray, true) + legend(selectedName(), blue);
    else
      opts.innerHTML =
        legend(t('Frames in course order', '按顺序排列的门框'), blue) +
        legend(t('Panels 1–5', '障碍板 1–5'), cobalt);
  }
  function methodPlot() {
    const target = 'method-plot';
    const titles = [
      t('Course map and planning buffer', '赛道与规划缓冲区'),
      t('The 13.5347 m grid route', '13.5347 m 栅格路线'),
      t('Planned vs. Simulated Trajectories', '规划轨迹与仿真轨迹对比'),
      t('Nominal speed through the bends', '弯道标称速度'),
      t('The final descent', '末段下降'),
      t('Minimum clearance bounds', '最小间隙下界'),
    ];
    const title = titles[step];
    $('method-title').textContent = title;
    const captions = [
      t(
        'Blue segments mark the openings. Shading shows the 0.20 m planning buffer around each red panel. The simulated flight was evaluated separately in 3D.',
        '蓝色线段为门，红色阴影为障碍板周围 0.20 m 的规划缓冲区。仿真飞行另行采用三维评估。',
      ),
      t(
        'A* evaluated 49 of 156 possible links. In the recorded MATLAB run, direction selection, search and assembly took 0.063708 s, excluding map preparation, smoothing and simulation.',
        'A* 核验了 156 条可能连接中的 49 条。该次 MATLAB 运行中，方向选择、搜索和路线拼接共耗时 0.063708 s，不含地图准备、平滑和仿真。',
      ),
      t(
        'Switch the layers to inspect where the selected flight departs from the original plan. The smoothed reference precedes command optimisation.',
        '切换图层，查看实际仿真飞行偏离初始规划的位置。平滑参考轨迹生成于指令优化之前。',
      ),
      t(
        'Horizontal speed estimated from the timed reference positions. The final flight used further command optimisation.',
        '根据带时间的参考位置估算水平速度。最终飞行另行优化了指令。',
      ),
      t(
        'Measured altitude from the two Simulink runs. The vertical lines mark their first recorded returns, at 6.90 s and 7.16 s.',
        '两次 Simulink 仿真记录的高度。竖线分别标记 6.90 s 和 7.16 s 的首次返航。',
      ),
      t(
        'Ring 3 was closest at about 3.882 s, before the 4.117 s crossing. Panel 5 had the lowest panel bound, at least 78.44 mm. Both figures describe a point mass.',
        '约 3.882 s 时最靠近圆环 3，早于 4.117 s 的穿越时刻。障碍板中第 5 块最近，间隙至少 78.44 mm。两项数值均基于质点模型。',
      ),
    ];
    $('method-caption').textContent = captions[step];
    if (step < 3) {
      course(
        target,
        title,
        [
          { points: STUDY.grid, name: t('Grid', '栅格'), color: gray, dash: '3 4', width: 1.7 },
          { points: xy(LAP.nominal), name: t('Plan', '参考'), color: white, dash: '7 5', width: 1.8 },
          { points: route, name: t('Flight', '飞行'), color: blue },
        ].filter((_, i) => layers[i]),
        step === 0,
      );
    } else if (step === 3) {
      const velocity = LAP.nominal.map(([s], i, a) => {
        const p = a[Math.max(0, i - 1)],
          q = a[Math.min(a.length - 1, i + 1)];
        return [s, Math.hypot(q[1] - p[1], q[2] - p[2]) / (q[0] - p[0])];
      });
      graph(
        target,
        title,
        [
          { points: velocity, name: t('Speed', '速度'), color: blue },
          {
            points: [
              [0, 2],
              [12, 2],
            ],
            name: t('Cap', '上限'),
            color: white,
            dash: '4 5',
            width: 1,
          },
        ],
        [0, 12],
        [0, 2.2],
        seq(0, 12, 2),
        seq(0, 2, 0.5),
        t('Speed (m/s)', '速度 (m/s)'),
        { unit: 'm/s', precision: 3 },
      );
    } else if (step === 4) {
      graph(
        target,
        title,
        [
          { points: altitude(stages.seed.series), name: t('Seed', '初始方案'), color: gray, dash: '5 4' },
          { points: altitude(selected), color: blue, name: selectedName() },
        ],
        [5, 9],
        [0, 0.6],
        seq(5, 9, 1),
        seq(0, 0.6, 0.1),
        zLabel(),
        {
          markers: [
            [6.9, blue],
            [7.16, gray],
          ],
        },
      );
    } else clearances(target, title);
  }

  let mode = 0,
    compare = 'base';
  const names = () => ({
    base: t('Original gains', '原始增益'),
    xy: t('Horizontal tuning', '水平整定'),
    z: t('Vertical tuning', '垂直整定'),
    seed: t('Refined commands', '指令优化'),
    flight: t('Selected flight', '选定飞行'),
  });
  function options(id, labels, which, change) {
    const el = $(id);
    el.innerHTML = labels
      .map((name, i) => `<button aria-pressed="${i === which}">${name}</button>`)
      .join('');
    [...el.children].forEach(
      (b, i) =>
        (b.onclick = () => {
          [...el.children].forEach((btn, j) => btn.setAttribute('aria-pressed', j === i));
          change(i);
        }),
    );
  }
  function experiments() {
    options(
      'experiments-options',
      [
        t('Flight paths', '飞行轨迹'),
        t('Altitude', '高度'),
        t('Return approach', '返航过程'),
        t('23 final trials', '最终 23 次试验'),
      ],
      mode,
      (i) => {
        mode = i;
        comparison();
        experimentPlot();
      },
    );
    comparison();
    experimentPlot();
  }
  function comparison() {
    const panel = $('comparison');
    if (mode === 3) {
      panel.innerHTML = `<p class="highlight">2 / 23</p><h3>${t('Trials passed every check', '通过全部检查的试验')}</h3>
      <p>${t('Trial 1 returned at 6.94 s. Trial 3 returned at 6.90 s with a larger clearance bound. Both stayed inside. Each of the other 21 trials exited after its first entry.', '第 1 次试验用时 6.94 s，第 3 次用时 6.90 s，且间隙下界更大。两者都持续留在区域内。其余 21 次试验均在首次进入后越界。')}</p>
      <p><a href="#failure">${t('Inspect the exit in Trial 4', '查看第 4 次试验的越界过程')} →</a></p>`;
      return;
    }
    const labels = names();
    const details = {
      base: t(
        'The original gains missed all five gates and hit Panels 4 and 5. A return time requires all five crossings.',
        '原始增益下的飞行漏过所有门，并撞到第 4、5 块障碍板。必须依次通过五道门，才能计入返航时间。',
      ),
      xy: t(
        'Only 2 of 32 horizontal gain pairs cleared all five gates without a panel contact. I chose horizontal proportional gains of 1.50 on x and 3.00 on y for the larger clearance bound. The flight left at 12.37 s.',
        '32 组水平增益中，仅两组无碰撞地通过五道门。我选择了间隙下界更大的一组，x、y 方向的比例增益分别为 1.50 和 3.00。飞行器在 12.37 s 越界。',
      ),
      z: t(
        'I tested 20 vertical pairs and chose a proportional gain of 1.50 and a derivative gain of 0.50. The minimum altitude rose from −0.2337 m to −0.0750 m. The run still left the region at 12.51 s.',
        '我测试了 20 组垂直增益，选定比例增益 1.50，微分增益 0.50。最低高度从 −0.2337 m 提高到 −0.0750 m，但仍在 12.51 s 越界。',
      ),
      seed: t(
        'This accepted 7.16 s run supplied the initial commands for Trial 3. The position records agree through 4.14 s.',
        '这次通过检查的 7.16 s 飞行为第 3 次试验提供了初始指令。两次记录在前 4.14 s 内的位置一致。',
      ),
    };
    panel.innerHTML =
      `<table><thead><tr><th>${t('Compare stage', '对比阶段')}</th><th>${t('Gates', '过门')}</th><th>${t('First entry', '首次进入')}</th><th>${t('Held to 30 s', '保持至 30 s')}</th></tr></thead><tbody>` +
      Object.entries(stages)
        .map(
          ([
            key,
            data,
          ]) => `<tr class="${compare === key ? 'chosen' : ''}" data-key="${key}"><td>${key === 'flight' ? '<strong class="accent">' + labels[key] + '</strong>' : '<button aria-pressed="' + (key === compare) + '">' + labels[key] + '</button>'}</td>
        <td>${data.count}/5</td><td>${data.entry ? data.entry.toFixed(2) + ' s' : '—'}</td><td class="${data.entry && !data.exit ? 'good' : ''}">${!data.entry ? '—' : data.exit ? t('No', '否') : t('Yes', '是')}</td></tr>`,
        )
        .join('') +
      '</tbody></table><p>' +
      details[compare] +
      '</p><p class="note">' +
      t(
        'Select a stage to compare it with the selected run. Entry is the first qualifying sample after Gate 2.',
        '选择一个阶段，与选定飞行对比。首次进入指通过方门 2 后第一个满足条件的样本。',
      ) +
      '</p>';
    panel.querySelectorAll('tr[data-key]:has(button)').forEach(
      (row) =>
        (row.onclick = () => {
          compare = row.dataset.key;
          comparison();
          experimentPlot();
          panel.querySelector('tr[data-key="' + compare + '"] button').focus({ preventScroll: true });
        }),
    );
  }
  function experimentPlot() {
    const id = 'experiment-plot',
      short = $(id).clientWidth < 420;
    const title = [
      t('Recorded trajectories', '记录的飞行轨迹'),
      t('Altitude over 30 seconds', '30 秒内的高度变化'),
      t('Maximum horizontal coordinate magnitude', '相对原点的水平偏差'),
      t('First entry across the final sweep', '最终一轮的首次进入时间'),
    ][mode];
    $('experiment-title').textContent = title;
    const other = stages[compare].series,
      name = names()[compare];
    $('experiment-legend').innerHTML =
      mode === 3
        ? legend(t('Accepted', '通过'), green) + legend(t('Exited', '越界'), gray)
        : legend(name, white, true) + legend(selectedName(), blue);
    let caption;
    if (mode === 0) {
      course(id, title, [
        { points: xy(other), name, color: white, dash: '5 5', width: 1.7 },
        { points: route, name: selectedName(), color: blue },
      ]);
      caption = t(
        'Top view in metres. Blue segments are checkpoint planes and red segments are panels. The paths show simulation outputs.',
        '俯视图，单位米。蓝色线段为检查点平面，红色线段为障碍板。两条轨迹均来自仿真输出。',
      );
    } else if (mode === 3) {
      distribution(id, title);
      caption = t(
        'The white outline marks Trial 3. Each dot gives a first entry time, including runs that later left the region.',
        '白圈标记第 3 次试验。每个点均表示首次进入时间，其中包含后续越界的试验。',
      );
    } else {
      const isZ = mode === 1,
        project = isZ ? altitude : horizontal;
      graph(
        id,
        title,
        [
          { points: project(other), name, color: white, dash: '5 4', width: 1.7 },
          { points: project(selected), name: selectedName(), color: blue },
        ],
        isZ ? [0, 30] : [5, 15],
        isZ ? [-0.3, 0.8] : [0, 4.8],
        isZ ? seq(0, 30, short ? 10 : 5) : seq(5, 15, short ? 2 : 1),
        isZ ? seq(-0.2, 0.8, 0.2) : seq(0, 4, 1),
        isZ ? zLabel() : 'max(|x|, |y|) (m)',
        {
          band: [0, 0.1],
          markers: [[6.9, blue], ...(stages[compare].entry ? [[stages[compare].entry, gray]] : [])],
        },
      );
      caption = isZ
        ? t(
            'The shaded band marks the return altitude range. Minimum z for this comparison stage was ',
            '阴影为返航高度范围。当前对比阶段的最低高度为 ',
          ) +
          stages[compare].minZ.toFixed(4) +
          ' m.'
        : t(
            'The larger absolute horizontal coordinate must fall below 0.10 m. Vertical lines mark qualifying first entries. Height must also be inside the box.',
            '水平坐标绝对值的较大者须低于 0.10 m。竖线为满足所有条件的首次进入时间。高度也必须符合要求。',
          );
    }
    $('experiment-caption').textContent = caption;
  }
  let axis = 0,
    terminal,
    zoom,
    aborted,
    playing = false,
    frameID = 0;
  const scrub = $('compare-time');
  function stop() {
    cancelAnimationFrame(frameID);
    playing = false;
    const btn = $('sync');
    btn.innerHTML = '<i>' + icon('play') + '</i>';
    Q.label(btn, t('Play comparison at 0.25×', '以 0.25 倍速对比播放'));
  }
  function timeJump(value) {
    stop();
    scrub.value = value;
    updateTerminal();
  }
  function initTerminal() {
    aborted = STUDY.trial4.map((p, i) => [(i + 630) / 100, ...p]);
    scrub.oninput = () => timeJump(+scrub.value);
    $('sync').onclick = () => {
      if (playing) {
        stop();
        return;
      }
      const start = performance.now(),
        from = +scrub.value === 820 ? 630 : +scrub.value;
      playing = true;
      $('sync').innerHTML = '<i>' + icon('pause') + '</i>';
      Q.label($('sync'), t('Pause comparison', '暂停对比'));
      function animate(now) {
        scrub.value = from + Math.round((now - start) / 40);
        updateTerminal();
        if (+scrub.value >= 820) stop();
        else frameID = requestAnimationFrame(animate);
      }
      frameID = requestAnimationFrame(animate);
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
    });
  }
  function failure() {
    stop();
    options('terminal-options', [t('Horizontal error', '水平偏差'), t('Altitude', '高度')], axis, (i) => {
      axis = i;
      terminalPlot();
    });
    $('terminal-legend').innerHTML =
      legend(t('Trial 4', '试验 4'), warm, true) +
      legend(t('Trial 3', '试验 3'), blue) +
      legend(t('Boundary', '边界'), green);
    const buttons = [
      [630, t('6.30 s · Start', '6.30 s · 开始')],
      [648, t('6.48 s · Trial 4 enters', '6.48 s · 试验 4 进入')],
      [654, t('6.54 s · Trial 4 exits', '6.54 s · 试验 4 越界')],
      [690, t('6.90 s · Trial 3 enters', '6.90 s · 试验 3 进入')],
    ];
    $('events').innerHTML = buttons
      .map(([s, text]) => '<button data-sec="' + s + '">' + text + '</button>')
      .join('');
    [...$('events').children].forEach((el) => (el.onclick = () => timeJump(+el.dataset.sec)));
    terminalPlot();
  }
  function terminalPlot() {
    const data = selected.slice(630, 821),
      project = axis ? altitude : horizontal;
    const lines = [
      { points: project(aborted), name: t('Trial 4', '试验 4'), color: warm, dash: '6 5' },
      { points: project(data), name: t('Trial 3', '试验 3'), color: blue },
    ];
    const narrow = $('terminal-plot').clientWidth < 500;
    const sx = 0.43,
      sy = 0.29;
    zoom = chart('zoom-plot', {
      title: t('Position in the return region', '返航区位置'),
      x: [-sx, sx],
      y: [-sy, sy],
      xt: seq(-0.4, 0.4, 0.2),
      yt: seq(-0.2, 0.2, 0.1),
      xlabel: 'x (m)',
      ylabel: 'y (m)',
      equal: true,
    });
    const { X, Y } = zoom;
    let svg = rect(X(-0.1), Y(0.1), X(0.1) - X(-0.1), Y(-0.1) - Y(0.1), '#80daba18', green);
    svg += zoom.path(xy(aborted), warm, 1.75, '5 5') + zoom.path(xy(data), blue, 1.75);
    for (const [i, points] of [aborted, data].entries())
      for (const [s, x, y, z] of points) {
        if (Math.abs(x) <= sx && Math.abs(y) <= sy)
          zoom.hint(
            x,
            y,
            t('Trial ', '试验 ') +
              (4 - i) +
              ' · ' +
              s.toFixed(2) +
              ' s<br>x ' +
              x.toFixed(5) +
              ' m<br>y ' +
              y.toFixed(5) +
              ' m<br>z ' +
              z.toFixed(5) +
              ' m',
          );
      }
    zoom.display(svg);
    terminal = graph(
      'terminal-plot',
      t('Final approach', '末段进近'),
      lines,
      [6.3, 8.2],
      [0, axis ? 0.25 : 0.45],
      seq(6.4, 8.2, narrow ? 0.4 : 0.2),
      axis ? seq(0, 0.25, 0.05) : seq(0, 0.4, 0.1),
      axis ? zLabel() : 'max(|x|, |y|) (m)',
      {
        band: [0, 0.1],
        digits: 5,
        height: Math.max(188, zoom.bot - zoom.top),
        markers: [
          [6.48, '#d7ae7ca0'],
          [6.54, warm],
          [6.9, blue],
        ],
        select: (i) => timeJump(i + 630),
      },
    );
    updateTerminal();
  }
  function updateTerminal() {
    if (!terminal) return;
    const tick = +scrub.value,
      sec = tick / 100;
    range(scrub);
    $('compare-clock').textContent = sec.toFixed(2) + ' s';
    scrub.setAttribute('aria-valuetext', sec.toFixed(2) + ' s');
    let a = line(terminal.X(sec), terminal.top, terminal.X(sec), terminal.bot, white, 1.25),
      b = '';
    for (const [id, p, color] of [
      [4, STUDY.trial4[tick - 630], warm],
      [3, LAP.xyz[tick], blue],
    ]) {
      const [x, y, z] = p;
      const value = axis ? z : Math.max(Math.abs(x), Math.abs(y));
      const dot = (x, y) => circle(x, y, 5, color, 'stroke="#0c1016" stroke-width="1.7"');
      const mark = (x, y, angle) =>
        '<path d="M-7 -5L1 0L-7 5Z" fill="' +
        color +
        '" transform="translate(' +
        x +
        ' ' +
        y +
        ') rotate(' +
        angle +
        ')"/>';
      a +=
        terminal.Y(value) < terminal.top
          ? mark(terminal.X(sec), terminal.top, -90)
          : dot(terminal.X(sec), terminal.Y(value));
      b += zoom.X(x) > zoom.r ? mark(zoom.r, Math.min(zoom.bot, zoom.Y(y)), 0) : dot(zoom.X(x), zoom.Y(y));
      $('read' + id).innerHTML =
        '<span style="color:' +
        color +
        '">' +
        t('Trial ', '试验 ') +
        id +
        ' · ' +
        (inside(p) ? t('Inside', '区域内') : t('Outside', '区域外')) +
        '</span> ' +
        p.map((v, i) => 'xyz'[i] + ' ' + v.toFixed(5)).join('  ') +
        ' m';
    }
    terminal.cursor(a);
    zoom.cursor(b);
    for (const button of $('events').children)
      button.setAttribute('aria-pressed', +button.dataset.sec === tick);
  }
  const draw = {
    methodology: () => {
      steps();
      methodPlot();
    },
    experiments,
    failure,
  };
  function refresh() {
    if (initialized) for (const key of active) draw[key]();
  }
  addEventListener('translate', refresh);
  const near = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          active.add(e.target.id);
          if (initialized) draw[e.target.id]();
          near.unobserve(e.target);
        }
    },
    { rootMargin: '650px' },
  );
  for (const id of sections) near.observe($(id));
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting && playing) stop();
  }).observe($('failure'));
  let width = innerWidth;
  addEventListener('resize', () => {
    if (width === innerWidth || !initialized) return;
    width = innerWidth;
    if (active.has('methodology')) methodPlot();
    if (active.has('experiments')) experimentPlot();
    if (active.has('failure')) terminalPlot();
  });
  loadStudy();
})();
