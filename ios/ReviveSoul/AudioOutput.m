#import <AVKit/AVKit.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTUtils.h>

// Opens the system's own picker for speakers, headphones and AirPlay.
@interface AudioOutput : NSObject <RCTBridgeModule>
@end

@implementation AudioOutput

RCT_EXPORT_MODULE();

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

static UIButton *FindButton(UIView *view)
{
  if ([view isKindOfClass:UIButton.class]) return (UIButton *)view;
  for (UIView *child in view.subviews) {
    UIButton *button = FindButton(child);
    if (button) return button;
  }
  return nil;
}

RCT_EXPORT_METHOD(show : (RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject)
{
  // iOS only opens the picker from its own button, so press that for the member.
  // The view stays in place while the picker is open, and the next one replaces it.
  static AVRoutePickerView *picker;
  UIView *host = RCTPresentedViewController().view;
  [picker removeFromSuperview];
  picker = [[AVRoutePickerView alloc]
      initWithFrame:CGRectMake(24, CGRectGetMaxY(host.bounds) - 80, 1, 1)];
  picker.alpha = 0.02;
  picker.userInteractionEnabled = NO;
  picker.accessibilityElementsHidden = YES;
  [host addSubview:picker];
  [picker layoutIfNeeded];
  UIButton *button = FindButton(picker);
  if (!host || !button) {
    reject(@"unavailable", @"The audio output picker is unavailable.", nil);
    return;
  }
  [button sendActionsForControlEvents:UIControlEventTouchUpInside];
  resolve(nil);
}

@end
