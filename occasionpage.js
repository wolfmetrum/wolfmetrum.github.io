// Computed data for season and service pages (zh and en).
const name = (d) => d.t[d.lang].occasions[d.o].name;
const songs = (d) => d.works.filter((w) => w.occasions.includes(d.o));

export default {
  eleventyComputed: {
    title: (d) => d.t[d.lang].occTitle.replace('{name}', name(d)),
    description: (d) => d.t[d.lang].occDesc.replace('{name}', name(d)).replace('{n}', songs(d).length),
  },
};
