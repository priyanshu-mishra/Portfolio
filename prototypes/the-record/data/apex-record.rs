use apex_kernel::ArenaKernel; use apex_types::MarketRegime;
// Same run as the repo's verify_determinism: seed 42, calm start, flash crash injected at tick 150, 300 ticks.
fn main(){ let mut k=ArenaKernel::new(42,MarketRegime::Calm); let mut f=vec![];
 for t in 1..=300u64 { if t==150 {k.trigger_flash_crash();} k.step_fast_tick(); let s=k.telemetry_snapshot(64);
  let side=|l:&Vec<apex_types::L2Level>| l.iter().map(|x| vec![x.price.0,x.total_qty.0,x.order_count as i64]).collect::<Vec<_>>();
  f.push(serde_json::json!({"t":t,"mid":s.clob_mid_price.0,"evm":s.evm_spot_price.0,"spread":s.spread_bps,"regime":format!("{:?}",s.regime),"b":side(&s.book.bids),"a":side(&s.book.asks)})); }
 println!("{}",serde_json::json!({"seed":42,"ticks":300,"crash_at":150,"hash":k.state_hash(),"frames":f})); }
