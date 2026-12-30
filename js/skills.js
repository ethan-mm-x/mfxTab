(function () {
  "use strict";

  /**
   * Matt 官方 skill 笔记。
   * ask-matt 放最上方：记不清用哪个时先问它。
   */
  window.MFXTAB_SKILL_NOTE = {
    lead: {
      name: "/ask-matt",
      text: "不知道该用哪个时，先输入这一条。它会按你现在要做的事，告诉你下一步用哪个。",
    },
    sections: [
      {
        title: "常用",
        items: [
          {
            name: "/grill-me",
            text: "还没想清楚要做什么时用。它会一直问你，直到方案清楚。",
          },
          {
            name: "/grill-with-docs",
            text: "在当前项目里把方案问清楚，并把结论记下来，下次还能接着看。",
          },
          {
            name: "/prototype",
            text: "聊天定不下来时用。先做个临时样子给你看、给你点，确认后再正式做；这个临时版本用完可以删。",
          },
          {
            name: "/implement",
            text: "已经决定怎么做了，让它按这个把功能做出来。",
          },
          {
            name: "/diagnosing-bugs",
            text: "功能坏了、报错或变慢时用。先找到每次都能重现问题的办法，再修。",
          },
          {
            name: "/tdd",
            text: "改功能前，先写一条现在应该失败的检查，改到这条检查通过。",
          },
          {
            name: "/code-review",
            text: "做完后检查一遍：有没有违反项目规矩，有没有做成你要的样子。",
          },
          {
            name: "/research",
            text: "要查官方文档、源码或接口时用。它去读原始资料，再告诉你结论和出处。",
          },
          {
            name: "/handoff",
            text: "这段对话要换个窗口继续时，先把做到哪了写下来。",
          },
          {
            name: "/wait-what",
            text: "刚才没听懂，让它换更简单的话再讲一遍。",
          },
          {
            name: "/pr",
            text: "准备合并代码时，帮你写清楚改了什么、怎么确认没问题。",
          },
        ],
      },
      {
        title: "偶尔用",
        items: [
          {
            name: "/to-spec",
            text: "讨论结束后，把结论整理成一份后面照着做的说明书。",
          },
          {
            name: "/to-tickets",
            text: "把说明书拆成几件能单独做完的小事，并写清先做哪件。",
          },
          {
            name: "/retro",
            text: "一轮做完后回头看，找出下次怎样少走弯路。",
          },
          {
            name: "/wizard",
            text: "必须你本人操作的步骤，比如登录后台、填写密钥，它会一步步带着你做。",
          },
          {
            name: "/teach",
            text: "想分几次学会一个概念时用，它会记住你学到哪了。",
          },
        ],
      },
    ],
  };
})();
