use objc2::rc::Retained;
use objc2::runtime::{AnyClass, AnyObject, Sel};
use objc2::{msg_send, sel};
use objc2_foundation::NSString;
use tauri::Webview;

const NEAR_SIXTY_FEATURE: &str = "PreferPageRenderingUpdatesNear60FPSEnabled";

pub fn follow_display_rate(webview: &Webview) {
    let outcome = webview.with_webview(|platform| {
        let view = platform.inner().cast::<AnyObject>();
        let is_lifted = unsafe { view.as_ref() }.is_some_and(lift_near_sixty_cap);
        log::info!("display rate followed is_lifted={is_lifted}");
    });
    if outcome.is_err() {
        log::warn!("display rate left at the page default");
    }
}

fn responds(target: &AnyObject, selector: Sel) -> bool {
    unsafe { msg_send![target, respondsToSelector: selector] }
}

fn lift_near_sixty_cap(view: &AnyObject) -> bool {
    let Some(class) = AnyClass::get(c"WKPreferences") else {
        return false;
    };
    let class_object: &AnyObject = unsafe { &*(class as *const AnyClass).cast::<AnyObject>() };
    if !responds(class_object, sel!(_features)) {
        return false;
    }
    let configuration: Retained<AnyObject> = unsafe { msg_send![view, configuration] };
    let preferences: Retained<AnyObject> = unsafe { msg_send![&*configuration, preferences] };
    if !responds(&preferences, sel!(_setEnabled:forFeature:)) {
        return false;
    }
    let features: Retained<AnyObject> = unsafe { msg_send![class, _features] };
    let count: usize = unsafe { msg_send![&*features, count] };
    let wanted = NSString::from_str(NEAR_SIXTY_FEATURE);
    (0..count).any(|position| {
        let feature: Retained<AnyObject> =
            unsafe { msg_send![&*features, objectAtIndex: position] };
        let key: Retained<NSString> = unsafe { msg_send![&*feature, key] };
        if !key.isEqualToString(&wanted) {
            return false;
        }
        let _: () = unsafe { msg_send![&*preferences, _setEnabled: false, forFeature: &*feature] };
        true
    })
}
