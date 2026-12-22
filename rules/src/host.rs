//! Random numbers, from the JS side's `game.R`.
use crate::data;

#[link(wasm_import_module = "host")]
extern "C" {
    fn rand() -> f64;
    fn uni(a: f64, b: f64) -> f64;
    fn pick(ptr: *const u8, len: usize) -> usize;
    fn wpick(ptr: *const f64, n: usize) -> usize;
}

/// uniform in [0, 1)
pub fn r() -> f64 {
    unsafe { rand() }
}

/// uniform in [lo, hi]
pub fn r_uni(lo: f64, hi: f64) -> f64 {
    unsafe { uni(lo, hi) }
}

/// one of `xs`, each as likely. The names go along (as JSON), so a test's `R.pick` can choose by name
pub fn r_pick<'a>(xs: &[&'a str]) -> &'a str {
    let j = serde_json::to_vec(xs).unwrap();
    xs[unsafe { pick(j.as_ptr(), j.len()) }]
}

/// an index, by weight
pub fn r_wpick(w: &[f64]) -> usize {
    unsafe { wpick(w.as_ptr(), w.len()) }
}

/// a consumable the shops sell: all but 정화, which comes only from the revelation
pub fn shop_cons() -> Vec<&'static str> {
    data::CONS.iter().map(|c| c.0).filter(|c| *c != "정화").collect()
}
