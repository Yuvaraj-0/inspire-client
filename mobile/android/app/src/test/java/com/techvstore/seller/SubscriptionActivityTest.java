package com.techvstore.seller;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.content.Intent;
import androidx.appcompat.app.AppCompatActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import com.razorpay.Checkout;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.Implementation;
import org.robolectric.annotation.Implements;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, shadows = SubscriptionActivityTest.FakeCheckout.class)
public class SubscriptionActivityTest {
    // Stop at the SDK boundary. The test never contacts a payment provider.
    @Implements(value = Checkout.class, isInAndroidSdk = false, callThroughByDefault = false)
    public static class FakeCheckout {
        static JSONObject options;
        static String key;
        @Implementation protected void setKeyID(String value) { key = value; }
        @Implementation protected void open(Activity activity, JSONObject value) { options = value; }
    }

    private SubscriptionActivity start(String id, String name, int amount) throws Exception {
        FakeCheckout.options = null;
        FakeCheckout.key = null;
        Intent intent = new Intent().putExtra("subscription",id).putExtra("name",name)
            .putExtra("key","rzp_test_example").putExtra("amount",amount);
        SubscriptionActivity activity = Robolectric.buildActivity(SubscriptionActivity.class, intent).setup().get();
        assertNotNull(FakeCheckout.options);
        assertEquals("rzp_test_example",FakeCheckout.key);
        assertEquals(id,FakeCheckout.options.getString("subscription_id"));
        assertEquals(amount,FakeCheckout.options.getInt("amount"));
        assertEquals("INR",FakeCheckout.options.getString("currency"));
        assertTrue(FakeCheckout.options.getString("description").contains(name));
        return activity;
    }

    @Test public void cancellationReturnsToBilling() throws Exception {
        SubscriptionActivity activity = start("sub_basic", "Basic", 29900);
        activity.onPaymentError(Checkout.PAYMENT_CANCELED, "cancelled");
        assertTrue(activity.isFinishing());
        assertEquals(Activity.RESULT_CANCELED, shadowOf(activity).getResultCode());
    }

    @Test public void paymentCallbackReturnsWithoutSensitiveData() throws Exception {
        SubscriptionActivity activity = start("sub_premium", "Premium", 69900);
        activity.onPaymentSuccess("pay_example");
        assertTrue(activity.isFinishing());
        assertEquals(Activity.RESULT_OK, shadowOf(activity).getResultCode());
        assertNull(shadowOf(activity).getResultIntent());
    }

    @Test public void networkFailureIsNotReportedAsSuccess() throws Exception {
        SubscriptionActivity activity = start("sub_custom", "Custom", 39900);
        activity.onPaymentError(Checkout.NETWORK_ERROR, "network");
        assertEquals(Activity.RESULT_FIRST_USER, shadowOf(activity).getResultCode());
    }

    @Test public void bridgeOpensSelectedSubscriptionOnce() throws Exception {
        AppCompatActivity host = Robolectric.buildActivity(AppCompatActivity.class).get();
        Intent[] launched = {null};
        SellerBillingPlugin plugin = new SellerBillingPlugin() {
            @Override public AppCompatActivity getActivity() { return host; }
            @Override public void startActivityForResult(PluginCall call, Intent intent, String callback) {
                assertNull(launched[0]);
                launched[0] = intent;
                assertEquals("checkoutClosed", callback);
            }
        };
        JSObject options = new JSObject("{\"key\":\"rzp_test_example\",\"subscriptionId\":\"sub_example\",\"name\":\"Basic\",\"amount\":29900}");
        String[] rejection = {null};
        PluginCall call = new PluginCall(null,"SellerBilling","test","open",options) {
            @Override public void reject(String message, String code) { rejection[0] = code; }
        };
        plugin.open(call);
        assertNull(rejection[0]);
        assertNotNull(launched[0]);
        assertEquals(SubscriptionActivity.class.getName(),launched[0].getComponent().getClassName());
        assertEquals("sub_example",launched[0].getStringExtra("subscription"));
        assertEquals(29900,launched[0].getIntExtra("amount",0));
        plugin.open(call);
        assertEquals("BUSY",rejection[0]);
    }

    @Test public void testBuildRejectsLiveCheckout() {
        JSObject options = new JSObject();
        options.put("key","rzp_live_example");
        options.put("subscriptionId","sub_example");
        options.put("name","Example");
        options.put("amount",29900);
        String[] rejection = {null};
        new SellerBillingPlugin().open(new PluginCall(null,"SellerBilling","test","open",options) {
            @Override public void reject(String message, String code) { rejection[0] = code; }
        });
        assertEquals("INVALID_SUBSCRIPTION",rejection[0]);
    }
}
