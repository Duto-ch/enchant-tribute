//! The game's rules, compiled to WebAssembly (build.sh -> game/rules.wasm) and called from game/rules.js.
//!
//! One call = one JSON request {m: method, a: args, s: state, ...} and one JSON reply. The state lives in the JS `Game`
//! object, because the page, the tuning tool and the tests read and change it directly; `Game` here is rebuilt from it per call.
//! Random numbers come from the JS side (`game.R`), so a seed or a test's fixed roll drives these rules too.
mod data;
mod game;
mod host;

use game::{Game, Item, Tables};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
struct Request {
    m: String,
    #[serde(default)]
    a: Vec<Value>,
    #[serde(default)]
    s: Option<Game>,
}

#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    Box::into_raw(vec![0u8; len].into_boxed_slice()) as *mut u8
}

/// # Safety
/// `ptr`/`len` must be a buffer from `alloc` that nothing else uses; it is freed here.
#[no_mangle]
pub unsafe extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, len)));
}

/// Takes ownership of the request buffer; returns (ptr << 32 | len) of the reply, which the caller frees with `dealloc`.
///
/// # Safety
/// `ptr`/`len` must be a buffer from `alloc` holding the request.
#[no_mangle]
pub unsafe extern "C" fn call(ptr: *mut u8, len: usize) -> u64 {
    let req = Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, len));
    let reply = match serde_json::from_slice::<Request>(&req) {
        Ok(r) => run(r),
        Err(e) => json!({ "err": e.to_string() }),
    };
    let out = serde_json::to_vec(&reply).unwrap().into_boxed_slice();
    let n = out.len();
    (Box::into_raw(out) as *mut u8 as u64) << 32 | n as u64
}

fn run(req: Request) -> Value {
    let t = Tables::get();
    let a = &req.a;
    let int = |i: usize| a.get(i).and_then(Value::as_i64);
    let num = |i: usize| a.get(i).and_then(Value::as_f64);
    let text = |i: usize| a.get(i).and_then(Value::as_str).unwrap_or("");
    let item = |i: usize| -> Item { serde_json::from_value(a[i].clone()).expect("item") };
    let items = |i: usize| a.get(i).filter(|v| !v.is_null()).map(|v| serde_json::from_value::<Vec<Item>>(v.clone()).expect("items"));

    // no game needed
    match req.m.as_str() {
        "tables" => return json!({ "r": t.export() }),
        "rollPos" => return json!({ "r": t.roll_pos(&item(0), text(1)) }),
        "optText" => return json!({ "r": t.opt_text(&item(0), text(1)) }),
        "itemName" => return json!({ "r": t.item_name(&item(0)) }),
        _ => {}
    }

    let mut g = req.s.expect("state");
    // questions: nothing changes, so no state goes back
    let r = match req.m.as_str() {
        "storageCap" => json!(g.storage_cap()),
        "consCap" => json!(g.cons_cap()),
        "value" => json!(g.value(&item(0))),
        "setMult" => json!(g.set_mult(&items(0).unwrap_or_default().iter().collect::<Vec<_>>())),
        "cap" => json!(g.cap()),
        "successRate" => json!(g.success_rate(&item(0))),
        "maxed" => json!(g.maxed(&item(0))),
        "groups" => json!(g.groups(items(0).as_ref().unwrap_or(&g.pile))),
        "total" => json!(g.total(items(0).as_ref().unwrap_or(&g.pile))),
        "canSlot" => json!(g.can_slot(text(0))),
        "canTribute" => json!(g.can_tribute(int(0))),
        "canStore" => json!(g.can_store(int(0))),
        "canEnchant" => json!(g.can_enchant()),
        "fee" => json!(g.fee(&item(0))),
        "canUse" => json!(g.can_use(text(0))),
        "canConfirm" => json!(g.can_confirm()),
        "jailCost" => json!(g.jail_cost(num(0))),
        "jailRerollCost" => json!(g.jail_reroll_cost()),
        "ghostRerollCost" => json!(g.ghost_reroll_cost()),
        "price" => json!(g.price(&serde_json::from_value(a[0].clone()).expect("ware"))),
        _ => Value::Null,
    };
    if !r.is_null() {
        return json!({ "r": r });
    }

    let r = match req.m.as_str() {
        "crit" => json!(g.crit()),
        "newItem" => json!(g.new_item()),
        "setT" => {
            let mut it = item(0);
            g.set_t(&mut it, text(1), int(2).expect("tier"));
            json!(it)
        }
        "startStage" => json!(g.start_stage(int(0).expect("stage"))),
        "chooseRev" => json!(g.choose_rev(a.first().and_then(Value::as_str))),
        "reroll" => json!(g.reroll()),
        "addCons" => json!(g.add_cons(text(0))),
        "gainCons" => json!(g.gain_cons(text(0))),
        "slotCons" => json!(g.slot_cons(text(0))),
        "unslotCons" => json!(g.unslot_cons(text(0))),
        "moveCons" => json!(g.move_cons(text(0), int(1).expect("slot"))),
        "beginPlay" => json!(g.begin_play()),
        "place" => json!(g.place(int(0))),
        "lift" => json!(g.lift()),
        "take" => json!(g.take(int(0))),
        "tribute" => json!(g.tribute(int(0))),
        "untribute" => json!(g.untribute(int(0))),
        "store" => json!(g.store(int(0))),
        "left" => json!(g.left()),
        "enchant" => json!(g.enchant()),
        "use" => json!(g.use_cons(text(0))),
        "confirm" => json!(g.confirm()),
        "jailBuy" => json!(g.jail_buy(int(0))),
        "jailReroll" => json!(g.jail_reroll()),
        "openShop" => json!(g.open_shop(false)),
        "ghostReroll" => json!(g.ghost_reroll()),
        "buy" => json!(g.buy(int(0))),
        m => return json!({ "err": format!("unknown method {m}") }),
    };
    json!({ "r": r, "s": g })
}
